import { and, asc, eq, inArray, lte, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  achievementUnlocks,
  activityLog,
  assignmentItems,
  companionInventory,
  companionProfiles,
  dailyAssignments,
  problems,
  reviewSchedules,
  rewardEvents,
  studyGoals,
} from "@/db/schema";
import { pushProblemPatch } from "@/lib/sheets/push";
import { COMPANION_CATALOG, STREAK_REWARDS, type Coat } from "@/lib/companion/catalog";
import { canonicalTopicRank, dateForPace, nextReview, paceForDeadline, shiftIsoDay } from "./scheduler";
import { getTodayData } from "./today";

async function grantReward(input: {
  userId: string;
  eventKey: string;
  eventType: string;
  problemId?: number;
  bondDelta: number;
  treatDelta: number;
  metadata?: Record<string, unknown>;
}) {
  return db.transaction(async (tx) => {
    const inserted = await tx
      .insert(rewardEvents)
      .values(input)
      .onConflictDoNothing()
      .returning({ id: rewardEvents.id });
    if (!inserted.length) return false;
    await tx
      .insert(companionProfiles)
      .values({ userId: input.userId })
      .onConflictDoNothing();
    await tx
      .update(companionProfiles)
      .set({
        bondPoints: sql`${companionProfiles.bondPoints} + ${input.bondDelta}`,
        treats: sql`${companionProfiles.treats} + ${input.treatDelta}`,
        updatedAt: new Date(),
      })
      .where(eq(companionProfiles.userId, input.userId));
    return true;
  });
}

async function unlock(userId: string, achievementKey: string) {
  await db
    .insert(achievementUnlocks)
    .values({ userId, achievementKey })
    .onConflictDoNothing();
}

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
  }

  const difficultyTreat =
    row.item.kind === "new"
      ? row.problem.difficulty?.toLowerCase() === "hard"
        ? 3
        : row.problem.difficulty?.toLowerCase() === "medium"
          ? 2
          : 1
      : row.item.kind === "bonus"
        ? 2
        : 0;
  await grantReward({
    userId,
    eventKey: `assignment-item:${itemId}`,
    eventType: row.item.kind === "new" ? "problem_complete" : "review_complete",
    problemId: row.problem.id,
    bondDelta: row.item.required ? 5 : 3,
    treatDelta: difficultyTreat,
    metadata: { kind: row.item.kind, difficulty: row.problem.difficulty },
  });
  await unlock(userId, row.item.kind === "new" ? "first-solve" : "first-review");
  if (row.problem.difficulty?.toLowerCase() === "hard") await unlock(userId, "first-hard");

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
    await grantReward({
      userId,
      eventKey: `daily-complete:${userId}:${row.assignment.assignmentDate}`,
      eventType: "daily_complete",
      bondDelta: 20,
      treatDelta: 10,
    });
    await db
      .update(companionProfiles)
      .set({ mood: "happy", updatedAt: new Date() })
      .where(eq(companionProfiles.userId, userId));
    if (wasDisappointed[0]?.mood === "disappointed") await unlock(userId, "comeback");
  }

  const data = await getTodayData(userId);
  if (data) {
    const milestone = STREAK_REWARDS.find((reward) => reward.days === data.streak.current);
    if (milestone) {
      await db
        .insert(companionInventory)
        .values({ userId, itemKey: milestone.key })
        .onConflictDoNothing();
    }
    if (data.progress.covered >= 30) await unlock(userId, "covered-30");
    if (data.progress.covered >= 100) await unlock(userId, "covered-100");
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
      await unlock(userId, "topic-master");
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
    if (Number(dueReviews?.count ?? 0) === 0) await unlock(userId, "reviews-clear");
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

export async function updateStudyGoal(
  userId: string,
  input: { targetDate?: string; dailyNewTarget?: number; maxDailyNew?: number },
  remaining: number,
  today: string,
) {
  const [goal] = await db.select().from(studyGoals).where(eq(studyGoals.userId, userId)).limit(1);
  if (!goal) return { ok: false as const, error: "goal_not_found", code: 404 };
  const maxDailyNew = input.maxDailyNew ?? goal.maxDailyNew;
  const deadlinePace = input.targetDate
    ? paceForDeadline(remaining, today, input.targetDate, maxDailyNew).planned
    : null;
  const dailyNewTarget = Math.min(
    input.dailyNewTarget ?? deadlinePace ?? goal.dailyNewTarget,
    maxDailyNew,
  );
  const targetDate = input.targetDate
    ? input.targetDate
    : input.dailyNewTarget
      ? dateForPace(remaining, today, dailyNewTarget)
      : goal.targetDate;
  await db
    .update(studyGoals)
    .set({ targetDate, dailyNewTarget, maxDailyNew, updatedAt: new Date() })
    .where(eq(studyGoals.userId, userId));
  return { ok: true as const };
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
