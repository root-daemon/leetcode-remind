import { and, asc, eq, inArray, lte, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  activityLog,
  assignmentItems,
  companionInventory,
  companionProfiles,
  dailyAssignments,
  problems,
  reviewItems,
  reviewSchedules,
  studyGoals,
} from "@/db/schema";
import { getUserTimezone, todayInTz } from "@/lib/accountability";
import { applyReviewRating } from "@/lib/revision/queue";
import { pushProblemPatch } from "@/lib/sheets/push";
import { COMPANION_CATALOG, type Coat } from "@/lib/companion/catalog";
import {
  canonicalTopicRank,
  dateForPace,
  nextReview,
  paceForDeadline,
  isRevisableStatus,
  planManualReviewSchedule,
  shiftIsoDay,
} from "./scheduler";
import { getTodayData } from "./today";
import {
  creditDailyComplete,
  creditProblemSolved,
  creditReviewComplete,
  grantStreakInventoryIfNeeded,
  markCompanionHappy,
  unlockAchievement,
} from "./rewards";

export type ManualReviewRating = "again" | "hard" | "good";

export async function completeAssignmentItem(
  userId: string,
  itemId: number,
  rating?: "again" | "hard" | "good",
) {
  const [row] = await db
    .select({ item: assignmentItems, assignment: dailyAssignments, problem: problems })
    .from(assignmentItems)
    .innerJoin(
      dailyAssignments,
      eq(assignmentItems.assignmentId, dailyAssignments.id),
    )
    .innerJoin(problems, eq(assignmentItems.problemId, problems.id))
    .where(
      and(eq(assignmentItems.id, itemId), eq(dailyAssignments.userId, userId)),
    )
    .limit(1);
  if (!row) return { ok: false as const, error: "not_found", code: 404 };
  if (row.item.state === "completed") return { ok: true as const, already: true };
  if ((row.item.kind === "review" || row.item.kind === "bonus") && !rating) {
    return { ok: false as const, error: "recall_rating_required", code: 400 };
  }

  const pushed = await pushProblemPatch(userId, row.problem.id, { status: "Done" });
  if (!pushed.ok) return { ok: false as const, error: pushed.error, code: pushed.code };

  await db
    .update(assignmentItems)
    .set({ state: "completed", completedAt: new Date(), recallRating: rating ?? null })
    .where(eq(assignmentItems.id, itemId));
  await db.insert(activityLog).values({
    userId,
    problemId: row.problem.id,
    fromStatus: row.problem.status,
    toStatus: "Done",
  });

  if (row.item.kind === "new") {
    await db
      .insert(reviewSchedules)
      .values({
        userId,
        problemId: row.problem.id,
        dueDate: shiftIsoDay(row.assignment.assignmentDate, 3),
        intervalDays: 3,
        goodStage: 0,
      })
      .onConflictDoUpdate({
        target: [reviewSchedules.userId, reviewSchedules.problemId],
        set: {
          dueDate: shiftIsoDay(row.assignment.assignmentDate, 3),
          intervalDays: 3,
          goodStage: 0,
          updatedAt: new Date(),
        },
      });
    await creditProblemSolved(userId, row.problem, {
      source: "assignment",
      kind: row.item.kind,
    });
  } else {
    const [schedule] = await db
      .select()
      .from(reviewSchedules)
      .where(
        and(
          eq(reviewSchedules.userId, userId),
          eq(reviewSchedules.problemId, row.problem.id),
        ),
      )
      .limit(1);
    const next = nextReview(
      rating!,
      schedule?.intervalDays ?? 1,
      schedule?.goodStage ?? 0,
    );
    await db
      .insert(reviewSchedules)
      .values({
        userId,
        problemId: row.problem.id,
        dueDate: shiftIsoDay(row.assignment.assignmentDate, next.intervalDays),
        intervalDays: next.intervalDays,
        goodStage: next.goodStage,
        lastReviewedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: [reviewSchedules.userId, reviewSchedules.problemId],
        set: {
          dueDate: shiftIsoDay(row.assignment.assignmentDate, next.intervalDays),
          intervalDays: next.intervalDays,
          goodStage: next.goodStage,
          lastReviewedAt: new Date(),
          updatedAt: new Date(),
        },
      });
    await creditReviewComplete({
      userId,
      problemId: row.problem.id,
      assignmentDate: row.assignment.assignmentDate,
      required: row.item.required,
      bonus: row.item.kind === "bonus",
      difficulty: row.problem.difficulty,
    });
  }

  const [remainingRequired] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(assignmentItems)
    .where(
      and(
        eq(assignmentItems.assignmentId, row.assignment.id),
        eq(assignmentItems.required, true),
        ne(assignmentItems.state, "completed"),
      ),
    );
  if (Number(remainingRequired?.count ?? 0) === 0) {
    const wasDisappointed = await db
      .select({ mood: companionProfiles.mood })
      .from(companionProfiles)
      .where(eq(companionProfiles.userId, userId))
      .limit(1);
    await db
      .update(dailyAssignments)
      .set({ completedAt: new Date() })
      .where(eq(dailyAssignments.id, row.assignment.id));
    await creditDailyComplete(userId, row.assignment.assignmentDate);
    await markCompanionHappy(userId);
    if (wasDisappointed[0]?.mood === "disappointed") {
      await unlockAchievement(userId, "comeback");
    }
  }

  const data = await getTodayData(userId);
  if (data) {
    await grantStreakInventoryIfNeeded(userId, data.streak.current);
    if (data.progress.covered >= 30) await unlockAchievement(userId, "covered-30");
    if (data.progress.covered >= 100) await unlockAchievement(userId, "covered-100");
    const topicRows = await db
      .select({ status: problems.status })
      .from(problems)
      .where(
        and(
          eq(problems.sheetSourceId, row.problem.sheetSourceId),
          row.problem.topic == null
            ? sql`${problems.topic} is null`
            : eq(problems.topic, row.problem.topic),
        ),
      );
    if (
      topicRows.length > 0 &&
      topicRows.every((problem) => ["done", "revisit"].includes(problem.status.toLowerCase()))
    ) {
      await unlockAchievement(userId, "topic-master");
    }
    const [dueReviews] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(reviewSchedules)
      .where(
        and(
          eq(reviewSchedules.userId, userId),
          lte(reviewSchedules.dueDate, row.assignment.assignmentDate),
        ),
      );
    if (Number(dueReviews?.count ?? 0) === 0) await unlockAchievement(userId, "reviews-clear");
  }
  return { ok: true as const };
}

export async function rerollAssignmentItem(
  userId: string,
  itemId: number,
  reason: string,
) {
  const [row] = await db
    .select({ item: assignmentItems, assignment: dailyAssignments, problem: problems })
    .from(assignmentItems)
    .innerJoin(dailyAssignments, eq(assignmentItems.assignmentId, dailyAssignments.id))
    .innerJoin(problems, eq(assignmentItems.problemId, problems.id))
    .where(and(eq(assignmentItems.id, itemId), eq(dailyAssignments.userId, userId)))
    .limit(1);
  if (!row) return { ok: false as const, error: "not_found", code: 404 };
  if (row.item.kind !== "new" || row.item.state !== "assigned") {
    return { ok: false as const, error: "not_rerollable", code: 400 };
  }
  if (row.assignment.rerollUsed) {
    return { ok: false as const, error: "reroll_already_used", code: 400 };
  }
  const existing = await db
    .select({ problemId: assignmentItems.problemId })
    .from(assignmentItems)
    .where(eq(assignmentItems.assignmentId, row.assignment.id));
  const excluded = existing.map((item) => item.problemId);
  const candidates = await db
    .select()
    .from(problems)
    .where(
      and(
        eq(problems.sheetSourceId, row.problem.sheetSourceId),
        inArray(problems.status, ["Not Started", "In Progress"]),
      ),
    )
    .orderBy(asc(problems.sheetRowIndex));
  const replacement = candidates
    .filter((problem) => !excluded.includes(problem.id))
    .sort((a, b) => {
      const sameA = a.topic === row.problem.topic ? 0 : 1;
      const sameB = b.topic === row.problem.topic ? 0 : 1;
      return (
        sameA - sameB ||
        canonicalTopicRank(a.topic) - canonicalTopicRank(b.topic) ||
        a.sheetRowIndex - b.sheetRowIndex
      );
    })[0];
  if (!replacement) return { ok: false as const, error: "no_replacement", code: 409 };

  await db.transaction(async (tx) => {
    await tx
      .update(assignmentItems)
      .set({ required: false, state: "rerolled", rerollReason: reason })
      .where(eq(assignmentItems.id, itemId));
    await tx.insert(assignmentItems).values({
      assignmentId: row.assignment.id,
      problemId: replacement.id,
      kind: "new",
      required: true,
    });
    await tx
      .update(dailyAssignments)
      .set({ rerollUsed: true })
      .where(eq(dailyAssignments.id, row.assignment.id));
  });
  return { ok: true as const };
}

export async function recordManualReview(
  userId: string,
  problemId: number,
  rating: ManualReviewRating,
) {
  const [problem] = await db
    .select()
    .from(problems)
    .where(eq(problems.id, problemId))
    .limit(1);
  if (!problem) return { ok: false as const, error: "not_found", code: 404 };

  if (!isRevisableStatus(problem.status)) {
    return { ok: false as const, error: "not_revisable", code: 400 };
  }
  const status = problem.status.toLowerCase();

  const tz = await getUserTimezone(userId);
  const today = todayInTz(tz);
  const [schedule] = await db
    .select()
    .from(reviewSchedules)
    .where(
      and(
        eq(reviewSchedules.userId, userId),
        eq(reviewSchedules.problemId, problemId),
      ),
    )
    .limit(1);

  const planned = planManualReviewSchedule(
    today,
    rating,
    schedule
      ? { intervalDays: schedule.intervalDays, goodStage: schedule.goodStage }
      : null,
  );

  await db
    .insert(reviewSchedules)
    .values({
      userId,
      problemId,
      dueDate: planned.dueDate,
      intervalDays: planned.intervalDays,
      goodStage: planned.goodStage,
      lastReviewedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [reviewSchedules.userId, reviewSchedules.problemId],
      set: {
        dueDate: planned.dueDate,
        intervalDays: planned.intervalDays,
        goodStage: planned.goodStage,
        lastReviewedAt: new Date(),
        updatedAt: new Date(),
      },
    });

  const [sm2Item] = await db
    .select({ id: reviewItems.id })
    .from(reviewItems)
    .where(
      and(eq(reviewItems.userId, userId), eq(reviewItems.problemId, problemId)),
    )
    .limit(1);
  if (sm2Item) {
    await applyReviewRating(userId, sm2Item.id, rating);
  }

  const nextTries = problem.tries + 1;
  const nextStatus = status === "revisit" ? "Done" : problem.status;
  const pushed = await pushProblemPatch(userId, problemId, {
    tries: nextTries,
    ...(nextStatus !== problem.status ? { status: nextStatus } : {}),
  });
  if (!pushed.ok) {
    return { ok: false as const, error: pushed.error, code: pushed.code };
  }

  if (nextStatus !== problem.status) {
    await db.insert(activityLog).values({
      userId,
      problemId,
      fromStatus: problem.status,
      toStatus: nextStatus,
    });
  }

  const openItems = await db
    .select({
      item: assignmentItems,
      assignment: dailyAssignments,
    })
    .from(assignmentItems)
    .innerJoin(
      dailyAssignments,
      eq(assignmentItems.assignmentId, dailyAssignments.id),
    )
    .where(
      and(
        eq(dailyAssignments.userId, userId),
        eq(assignmentItems.problemId, problemId),
        ne(assignmentItems.state, "completed"),
        inArray(assignmentItems.kind, ["review", "bonus"]),
      ),
    );

  for (const row of openItems) {
    await db
      .update(assignmentItems)
      .set({
        state: "completed",
        completedAt: new Date(),
        recallRating: rating,
      })
      .where(eq(assignmentItems.id, row.item.id));
    await creditReviewComplete({
      userId,
      problemId,
      assignmentDate: row.assignment.assignmentDate,
      required: row.item.required,
      bonus: row.item.kind === "bonus",
      difficulty: problem.difficulty,
    });
  }

  return {
    ok: true as const,
    nextDueDate: planned.dueDate,
    intervalDays: planned.intervalDays,
    tries: nextTries,
    status: nextStatus,
  };
}

export async function updateStudyGoal(
  userId: string,
  input: { targetDate?: string; dailyNewTarget?: number; maxDailyNew?: number },
  remaining: number,
  today: string,
) {
  const [goal] = await db.select().from(studyGoals).where(eq(studyGoals.userId, userId)).limit(1);
  if (input.targetDate && input.targetDate < today) {
    return { ok: false as const, error: "target_date_in_past", code: 400 };
  }
  const maxDailyNew = input.maxDailyNew ?? goal?.maxDailyNew ?? 3;
  const deadlinePace = input.targetDate
    ? paceForDeadline(remaining, today, input.targetDate, maxDailyNew).planned
    : null;
  const dailyNewTarget = Math.min(
    input.dailyNewTarget ?? deadlinePace ?? goal?.dailyNewTarget ?? 1,
    maxDailyNew,
  );
  const targetDate = input.targetDate
    ? input.targetDate
    : input.dailyNewTarget
      ? dateForPace(remaining, today, dailyNewTarget)
      : (goal?.targetDate ?? dateForPace(remaining, today, dailyNewTarget));
  await db
    .insert(studyGoals)
    .values({ userId, targetDate, dailyNewTarget, maxDailyNew })
    .onConflictDoUpdate({
      target: studyGoals.userId,
      set: { targetDate, dailyNewTarget, maxDailyNew, updatedAt: new Date() },
    });
  return { ok: true as const, targetDate, dailyNewTarget, maxDailyNew };
}

export async function updateCompanion(
  userId: string,
  input: { name?: string; coat?: Coat },
) {
  await db
    .insert(companionProfiles)
    .values({ userId })
    .onConflictDoNothing();
  await db
    .update(companionProfiles)
    .set({ ...input, updatedAt: new Date() })
    .where(eq(companionProfiles.userId, userId));
  return { ok: true as const };
}

export async function purchaseCompanionItem(userId: string, itemKey: string) {
  const item = COMPANION_CATALOG.find((candidate) => candidate.key === itemKey);
  if (!item) return { ok: false as const, error: "unknown_item", code: 404 };
  const [owned] = await db
    .select()
    .from(companionInventory)
    .where(
      and(
        eq(companionInventory.userId, userId),
        eq(companionInventory.itemKey, itemKey),
      ),
    )
    .limit(1);
  if (owned) return { ok: true as const, already: true };
  const result = await db.transaction(async (tx) => {
    const [profile] = await tx
      .select()
      .from(companionProfiles)
      .where(eq(companionProfiles.userId, userId))
      .limit(1);
    if (!profile || profile.treats < item.price) return false;
    await tx
      .update(companionProfiles)
      .set({ treats: profile.treats - item.price, updatedAt: new Date() })
      .where(eq(companionProfiles.userId, userId));
    await tx.insert(companionInventory).values({ userId, itemKey });
    return true;
  });
  return result
    ? { ok: true as const }
    : { ok: false as const, error: "not_enough_treats", code: 400 };
}

export async function equipCompanionItem(userId: string, itemKey: string) {
  const item = COMPANION_CATALOG.find((candidate) => candidate.key === itemKey);
  if (!item) return { ok: false as const, error: "unknown_item", code: 404 };
  const [owned] = await db
    .select()
    .from(companionInventory)
    .where(
      and(
        eq(companionInventory.userId, userId),
        eq(companionInventory.itemKey, itemKey),
      ),
    )
    .limit(1);
  if (!owned) return { ok: false as const, error: "not_owned", code: 403 };
  await db.transaction(async (tx) => {
    const categoryKeys = COMPANION_CATALOG.filter((candidate) => candidate.category === item.category).map(
      (candidate) => candidate.key,
    );
    if (categoryKeys.length) {
      await tx
        .update(companionInventory)
        .set({ equipped: false })
        .where(
          and(
            eq(companionInventory.userId, userId),
            inArray(companionInventory.itemKey, categoryKeys),
          ),
        );
    }
    await tx
      .update(companionInventory)
      .set({ equipped: true })
      .where(
        and(
          eq(companionInventory.userId, userId),
          eq(companionInventory.itemKey, itemKey),
        ),
      );
  });
  return { ok: true as const };
}
