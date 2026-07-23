import { and, eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  achievementUnlocks,
  companionInventory,
  companionProfiles,
  rewardEvents,
  type Problem,
} from "@/db/schema";
import { ACHIEVEMENTS, STREAK_REWARDS } from "@/lib/companion/catalog";

export function treatDeltaForDifficulty(difficulty: string | null | undefined) {
  const value = difficulty?.toLowerCase();
  if (value === "hard") return 3;
  if (value === "medium") return 2;
  return 1;
}

export function problemCompleteEventKey(userId: string, problemId: number) {
  return `problem-complete:${userId}:${problemId}`;
}

export function reviewCompleteEventKey(
  userId: string,
  problemId: number,
  assignmentDate: string,
) {
  return `review-complete:${userId}:${problemId}:${assignmentDate}`;
}

export function dailyCompleteEventKey(userId: string, assignmentDate: string) {
  return `daily-complete:${userId}:${assignmentDate}`;
}

export function moodMissEventKey(userId: string, missedDate: string) {
  return `mood-miss:${userId}:${missedDate}`;
}

export async function grantReward(input: {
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
    if (input.bondDelta !== 0 || input.treatDelta !== 0) {
      await tx
        .update(companionProfiles)
        .set({
          bondPoints: sql`${companionProfiles.bondPoints} + ${input.bondDelta}`,
          treats: sql`${companionProfiles.treats} + ${input.treatDelta}`,
          updatedAt: new Date(),
        })
        .where(eq(companionProfiles.userId, input.userId));
    }
    return true;
  });
}

export async function unlockAchievement(userId: string, achievementKey: string) {
  if (!ACHIEVEMENTS.some((achievement) => achievement.key === achievementKey)) {
    return;
  }
  await db
    .insert(achievementUnlocks)
    .values({ userId, achievementKey })
    .onConflictDoNothing();
}

export async function hasProblemCompleteReward(userId: string, problemId: number) {
  const [existing] = await db
    .select({ id: rewardEvents.id })
    .from(rewardEvents)
    .where(
      and(
        eq(rewardEvents.userId, userId),
        eq(rewardEvents.problemId, problemId),
        eq(rewardEvents.eventType, "problem_complete"),
      ),
    )
    .limit(1);
  return Boolean(existing);
}

/**
 * Credit companion progress for any solved problem — Today's assignment,
 * Problems page, sheet sync, or historical backfill. Idempotent per problem.
 */
export async function creditProblemSolved(
  userId: string,
  problem: Pick<Problem, "id" | "difficulty">,
  metadata: Record<string, unknown> = {},
) {
  if (await hasProblemCompleteReward(userId, problem.id)) return false;

  const granted = await grantReward({
    userId,
    eventKey: problemCompleteEventKey(userId, problem.id),
    eventType: "problem_complete",
    problemId: problem.id,
    bondDelta: 5,
    treatDelta: treatDeltaForDifficulty(problem.difficulty),
    metadata: {
      difficulty: problem.difficulty,
      ...metadata,
    },
  });
  if (!granted) return false;

  await unlockAchievement(userId, "first-solve");
  if (problem.difficulty?.toLowerCase() === "hard") {
    await unlockAchievement(userId, "first-hard");
  }
  return true;
}

export async function creditReviewComplete(input: {
  userId: string;
  problemId: number;
  assignmentDate: string;
  required: boolean;
  bonus: boolean;
  difficulty?: string | null;
}) {
  const granted = await grantReward({
    userId: input.userId,
    eventKey: reviewCompleteEventKey(
      input.userId,
      input.problemId,
      input.assignmentDate,
    ),
    eventType: "review_complete",
    problemId: input.problemId,
    bondDelta: input.required ? 5 : 3,
    treatDelta: input.bonus ? 2 : 0,
    metadata: { difficulty: input.difficulty, bonus: input.bonus },
  });
  if (granted) await unlockAchievement(input.userId, "first-review");
  return granted;
}

export async function creditDailyComplete(userId: string, assignmentDate: string) {
  return grantReward({
    userId,
    eventKey: dailyCompleteEventKey(userId, assignmentDate),
    eventType: "daily_complete",
    bondDelta: 20,
    treatDelta: 10,
  });
}

export async function applyMissedDayMood(userId: string, missedDate: string) {
  const noted = await grantReward({
    userId,
    eventKey: moodMissEventKey(userId, missedDate),
    eventType: "mood_miss",
    bondDelta: 0,
    treatDelta: 0,
    metadata: { missedDate },
  });
  if (!noted) return false;
  await db
    .update(companionProfiles)
    .set({ mood: "disappointed", updatedAt: new Date() })
    .where(eq(companionProfiles.userId, userId));
  return true;
}

export async function markCompanionHappy(userId: string) {
  await db
    .update(companionProfiles)
    .set({ mood: "happy", updatedAt: new Date() })
    .where(eq(companionProfiles.userId, userId));
}

export async function grantStreakInventoryIfNeeded(
  userId: string,
  currentStreak: number,
) {
  const milestone = STREAK_REWARDS.find((reward) => reward.days === currentStreak);
  if (!milestone) return;
  await db
    .insert(companionInventory)
    .values({ userId, itemKey: milestone.key })
    .onConflictDoNothing();
}
