import { and, asc, eq, isNull, lte, ne, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  assignmentItems,
  companionProfiles,
  dailyAssignments,
  problems,
  reviewSchedules,
  rewardEvents,
  users,
} from "@/db/schema";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import { shiftIsoDay, todayInTimezone } from "./scheduler";
import {
  creditDailyComplete,
  creditProblemSolved,
  markCompanionHappy,
  unlockAchievement,
} from "./rewards";

const COVERED = new Set(["done", "revisit"]);

async function getTimezone(userId: string) {
  const [user] = await db
    .select({ timezone: users.timezone })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return user?.timezone ?? "Asia/Kolkata";
}

async function ensureFirstReview(
  userId: string,
  problemId: number,
  assignmentDate: string,
) {
  await db
    .insert(reviewSchedules)
    .values({
      userId,
      problemId,
      dueDate: shiftIsoDay(assignmentDate, 3),
      intervalDays: 3,
      goodStage: 0,
    })
    .onConflictDoUpdate({
      target: [reviewSchedules.userId, reviewSchedules.problemId],
      set: {
        dueDate: shiftIsoDay(assignmentDate, 3),
        intervalDays: 3,
        goodStage: 0,
        updatedAt: new Date(),
      },
    });
}

async function finalizeDailyIfComplete(
  userId: string,
  assignmentId: number,
  assignmentDate: string,
) {
  const [remainingRequired] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(assignmentItems)
    .where(
      and(
        eq(assignmentItems.assignmentId, assignmentId),
        eq(assignmentItems.required, true),
        ne(assignmentItems.state, "completed"),
      ),
    );
  if (Number(remainingRequired?.count ?? 0) !== 0) return false;

  const [profile] = await db
    .select({ mood: companionProfiles.mood })
    .from(companionProfiles)
    .where(eq(companionProfiles.userId, userId))
    .limit(1);

  await db
    .update(dailyAssignments)
    .set({ completedAt: new Date() })
    .where(
      and(
        eq(dailyAssignments.id, assignmentId),
        isNull(dailyAssignments.completedAt),
      ),
    );

  const granted = await creditDailyComplete(userId, assignmentDate);
  await markCompanionHappy(userId);
  if (profile?.mood === "disappointed") {
    await unlockAchievement(userId, "comeback");
  }
  return granted;
}

/**
 * When a problem becomes Done/Revisit from any surface, sync open Today items
 * and credit companion progress.
 */
export async function syncAssignmentsForSolvedProblem(
  userId: string,
  problemId: number,
  options: {
    source?: string;
  } = {},
) {
  const [problem] = await db
    .select()
    .from(problems)
    .where(eq(problems.id, problemId))
    .limit(1);
  if (!problem || !COVERED.has(problem.status.toLowerCase())) {
    return { credited: false, syncedItems: 0 };
  }

  const credited = await creditProblemSolved(userId, problem, {
    source: options.source ?? "sync",
  });

  // Any freshly credited solve (including off-trail) gets a first review slot.
  if (credited) {
    const [existingSchedule] = await db
      .select({ problemId: reviewSchedules.problemId })
      .from(reviewSchedules)
      .where(
        and(
          eq(reviewSchedules.userId, userId),
          eq(reviewSchedules.problemId, problemId),
        ),
      )
      .limit(1);
    if (!existingSchedule) {
      const timezone = await getTimezone(userId);
      const today = todayInTimezone(timezone);
      await db.insert(reviewSchedules).values({
        userId,
        problemId,
        dueDate: shiftIsoDay(today, 3),
        intervalDays: 3,
        goodStage: 0,
      });
    }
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
        eq(assignmentItems.kind, "new"),
        ne(assignmentItems.state, "completed"),
        ne(assignmentItems.state, "rerolled"),
      ),
    );

  let syncedItems = 0;
  for (const row of openItems) {
    await db
      .update(assignmentItems)
      .set({
        state: "completed",
        completedAt: new Date(),
        recallRating: null,
      })
      .where(eq(assignmentItems.id, row.item.id));

    await ensureFirstReview(
      userId,
      problemId,
      row.assignment.assignmentDate,
    );

    await finalizeDailyIfComplete(
      userId,
      row.assignment.id,
      row.assignment.assignmentDate,
    );
    syncedItems++;
  }

  return { credited, syncedItems };
}

/**
 * Credit prior Done/Revisit problems that never went through Today's trail,
 * and align open assignment items with sheet status.
 */
export async function reconcileCompanionProgress(userId: string) {
  const active = await getActiveSheetForUser(userId);
  if (!active) {
    return {
      backfilled: 0,
      syncedItems: 0,
      covered: 0,
      alreadyCredited: 0,
    };
  }

  const timezone = await getTimezone(userId);
  const today = todayInTimezone(timezone);

  const covered = await db
    .select({
      id: problems.id,
      difficulty: problems.difficulty,
      topic: problems.topic,
      sheetSourceId: problems.sheetSourceId,
      status: problems.status,
    })
    .from(problems)
    .where(
      and(
        eq(problems.sheetSourceId, active.id),
        sql`lower(${problems.status}) in ('done', 'revisit')`,
      ),
    )
    .orderBy(asc(problems.id));

  const existingProblemRewards = await db
    .select({ problemId: rewardEvents.problemId })
    .from(rewardEvents)
    .where(
      and(
        eq(rewardEvents.userId, userId),
        eq(rewardEvents.eventType, "problem_complete"),
      ),
    );
  const rewarded = new Set(
    existingProblemRewards
      .map((row) => row.problemId)
      .filter((id): id is number => id != null),
  );
  const alreadyCredited = rewarded.size;

  let backfilled = 0;
  for (const problem of covered) {
    if (rewarded.has(problem.id)) continue;
    const granted = await creditProblemSolved(userId, problem, {
      source: "backfill",
    });
    if (granted) {
      backfilled++;
      rewarded.add(problem.id);
    }
  }

  const staleItems = await db
    .select({
      problemId: assignmentItems.problemId,
    })
    .from(assignmentItems)
    .innerJoin(
      dailyAssignments,
      eq(assignmentItems.assignmentId, dailyAssignments.id),
    )
    .innerJoin(problems, eq(assignmentItems.problemId, problems.id))
    .where(
      and(
        eq(dailyAssignments.userId, userId),
        eq(assignmentItems.kind, "new"),
        ne(assignmentItems.state, "completed"),
        ne(assignmentItems.state, "rerolled"),
        sql`lower(${problems.status}) in ('done', 'revisit')`,
      ),
    );

  let syncedItems = 0;
  const seen = new Set<number>();
  for (const row of staleItems) {
    if (seen.has(row.problemId)) continue;
    seen.add(row.problemId);
    const result = await syncAssignmentsForSolvedProblem(userId, row.problemId, {
      source: "reconcile",
    });
    syncedItems += result.syncedItems;
  }

  if (covered.length > 0) await unlockAchievement(userId, "first-solve");
  if (covered.some((problem) => problem.difficulty?.toLowerCase() === "hard")) {
    await unlockAchievement(userId, "first-hard");
  }
  if (covered.length >= 30) await unlockAchievement(userId, "covered-30");
  if (covered.length >= 100) await unlockAchievement(userId, "covered-100");

  const topics = [...new Set(covered.map((problem) => problem.topic))];
  for (const topic of topics) {
    const topicRows = await db
      .select({ status: problems.status })
      .from(problems)
      .where(
        and(
          eq(problems.sheetSourceId, active.id),
          topic == null
            ? sql`${problems.topic} is null`
            : eq(problems.topic, topic),
        ),
      );
    if (
      topicRows.length > 0 &&
      topicRows.every((problem) => COVERED.has(problem.status.toLowerCase()))
    ) {
      await unlockAchievement(userId, "topic-master");
      break;
    }
  }

  const [dueReviews] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(reviewSchedules)
    .where(
      and(eq(reviewSchedules.userId, userId), lte(reviewSchedules.dueDate, today)),
    );
  if (Number(dueReviews?.count ?? 0) === 0 && covered.length > 0) {
    await unlockAchievement(userId, "reviews-clear");
  }

  return {
    backfilled,
    syncedItems,
    covered: covered.length,
    alreadyCredited,
  };
}
