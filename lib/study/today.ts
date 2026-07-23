import {
  and,
  asc,
  desc,
  eq,
  lte,
  sql,
} from "drizzle-orm";
import { db } from "@/db";
import {
  achievementUnlocks,
  assignmentItems,
  companionInventory,
  companionProfiles,
  dailyAssignments,
  problems,
  reviewSchedules,
  rewardEvents,
  studyGoals,
  users,
} from "@/db/schema";
import { getActiveSheetForUser } from "@/lib/notifications/stats";
import {
  canonicalTopicRank,
  dateForPace,
  paceForDeadline,
  shiftIsoDay,
  todayInTimezone,
} from "./scheduler";
import { ACHIEVEMENTS, COMPANION_CATALOG, STREAK_REWARDS } from "@/lib/companion/catalog";
import { reconcileCompanionProgress } from "./reconcile";
import { applyMissedDayMood, grantStreakInventoryIfNeeded } from "./rewards";

const COVERED = new Set(["done", "revisit"]);

export type TodayItem = {
  id: number;
  problemId: number;
  kind: "new" | "review" | "bonus";
  required: boolean;
  state: string;
  recallRating: string | null;
  question: string;
  topic: string | null;
  difficulty: string | null;
  leetcodeSlug: string | null;
};

async function getTimezone(userId: string) {
  const [row] = await db
    .select({ timezone: users.timezone })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return row?.timezone ?? "Asia/Kolkata";
}

async function ensureCompanion(userId: string) {
  await db
    .insert(companionProfiles)
    .values({ userId })
    .onConflictDoNothing();
  const [profile] = await db
    .select()
    .from(companionProfiles)
    .where(eq(companionProfiles.userId, userId))
    .limit(1);
  return profile;
}

async function getProblemRows(sheetSourceId: number) {
  return db
    .select()
    .from(problems)
    .where(eq(problems.sheetSourceId, sheetSourceId))
    .orderBy(asc(problems.sheetRowIndex));
}

async function ensureGoal(userId: string, remaining: number, today: string) {
  const [existing] = await db
    .select()
    .from(studyGoals)
    .where(eq(studyGoals.userId, userId))
    .limit(1);
  if (existing) return existing;

  const dailyNewTarget = Math.min(3, Math.max(1, remaining));
  const targetDate = dateForPace(remaining, today, dailyNewTarget);
  const [created] = await db
    .insert(studyGoals)
    .values({ userId, targetDate, dailyNewTarget, maxDailyNew: 3 })
    .returning();
  return created;
}

async function seedExplicitRevisits(
  userId: string,
  today: string,
  rows: Awaited<ReturnType<typeof getProblemRows>>,
) {
  const revisitRows = rows.filter((p) => p.status.toLowerCase() === "revisit");
  if (!revisitRows.length) return;
  await db
    .insert(reviewSchedules)
    .values(
      revisitRows.map((p) => ({
        userId,
        problemId: p.id,
        dueDate: today,
        intervalDays: 1,
        goodStage: 0,
      })),
    )
    .onConflictDoNothing();
}

async function ensureAssignment(
  userId: string,
  sheetSourceId: number,
  today: string,
  rows: Awaited<ReturnType<typeof getProblemRows>>,
  goal: Awaited<ReturnType<typeof ensureGoal>>,
) {
  const [existing] = await db
    .select()
    .from(dailyAssignments)
    .where(
      and(
        eq(dailyAssignments.userId, userId),
        eq(dailyAssignments.assignmentDate, today),
      ),
    )
    .limit(1);
  if (existing) return existing;

  const remainingRows = rows.filter(
    (p) => !COVERED.has(p.status.toLowerCase()),
  );
  const pace = paceForDeadline(
    remainingRows.length,
    today,
    goal.targetDate,
    goal.maxDailyNew,
  );
  // Respect a lower explicitly selected daily pace, while deadline pressure may
  // gently raise it by one up to the cap.
  const plannedNew = Math.min(
    goal.maxDailyNew,
    Math.max(goal.dailyNewTarget, Math.min(pace.planned, goal.dailyNewTarget + 1)),
    remainingRows.length,
  );

  const [assignment] = await db
    .insert(dailyAssignments)
    .values({ userId, assignmentDate: today, plannedNew })
    .returning();

  const rankedNew = remainingRows
    .filter((p) => p.status.toLowerCase() !== "revisit")
    .sort((a, b) => {
      const topic = canonicalTopicRank(a.topic) - canonicalTopicRank(b.topic);
      return topic || a.sheetRowIndex - b.sheetRowIndex;
    })
    .slice(0, plannedNew);

  if (rankedNew.length) {
    await db.insert(assignmentItems).values(
      rankedNew.map((p) => ({
        assignmentId: assignment.id,
        problemId: p.id,
        kind: "new",
        required: true,
      })),
    );
  }

  const due = await db
    .select({ schedule: reviewSchedules, problem: problems })
    .from(reviewSchedules)
    .innerJoin(problems, eq(reviewSchedules.problemId, problems.id))
    .where(
      and(
        eq(reviewSchedules.userId, userId),
        eq(problems.sheetSourceId, sheetSourceId),
        lte(reviewSchedules.dueDate, today),
      ),
    )
    .orderBy(asc(reviewSchedules.dueDate), asc(problems.sheetRowIndex));

  const selectedIds = new Set(rankedNew.map((p) => p.id));
  const reviewRows = due.filter((r) => !selectedIds.has(r.problem.id)).slice(0, 10);
  if (reviewRows.length) {
    await db.insert(assignmentItems).values(
      reviewRows.map((row, index) => ({
        assignmentId: assignment.id,
        problemId: row.problem.id,
        kind: index < 2 ? "review" : "bonus",
        required: index < 2,
      })),
    );
  }

  return assignment;
}

function eventDay(date: Date, timezone: string) {
  return todayInTimezone(timezone, date);
}

async function getStreaks(userId: string, today: string, timezone: string) {
  const events = await db
    .select({ occurredAt: rewardEvents.occurredAt })
    .from(rewardEvents)
    .where(
      and(
        eq(rewardEvents.userId, userId),
        eq(rewardEvents.eventType, "daily_complete"),
      ),
    )
    .orderBy(asc(rewardEvents.occurredAt));
  const days = [...new Set(events.map((e) => eventDay(e.occurredAt, timezone)))];
  const set = new Set(days);
  let cursor = set.has(today) ? today : shiftIsoDay(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor = shiftIsoDay(cursor, -1);
  }
  let best = 0;
  let run = 0;
  let previous: string | null = null;
  for (const day of days) {
    run = previous && shiftIsoDay(previous, 1) === day ? run + 1 : 1;
    best = Math.max(best, run);
    previous = day;
  }
  return { current, best };
}

export async function getTodayData(userId: string) {
  const active = await getActiveSheetForUser(userId);
  if (!active) return null;
  const timezone = await getTimezone(userId);
  const today = todayInTimezone(timezone);
  const rows = await getProblemRows(active.id);
  const remaining = rows.filter((p) => !COVERED.has(p.status.toLowerCase())).length;
  const covered = rows.length - remaining;
  const goal = await ensureGoal(userId, remaining, today);
  await Promise.all([
    ensureCompanion(userId),
    seedExplicitRevisits(userId, today, rows),
  ]);
  const assignment = await ensureAssignment(
    userId,
    active.id,
    today,
    rows,
    goal,
  );

  // Credit prior Done/Revisit rows and sync assignment items marked outside Today.
  const reconciliation = await reconcileCompanionProgress(userId);

  // An incomplete previous assignment changes mood once, never on every page load.
  const yesterday = shiftIsoDay(today, -1);
  const [missed] = await db
    .select({ id: dailyAssignments.id })
    .from(dailyAssignments)
    .where(
      and(
        eq(dailyAssignments.userId, userId),
        eq(dailyAssignments.assignmentDate, yesterday),
        sql`${dailyAssignments.completedAt} is null`,
      ),
    )
    .limit(1);
  if (missed) await applyMissedDayMood(userId, yesterday);

  const itemRows = await db
    .select({ item: assignmentItems, problem: problems })
    .from(assignmentItems)
    .innerJoin(problems, eq(assignmentItems.problemId, problems.id))
    .where(eq(assignmentItems.assignmentId, assignment.id))
    .orderBy(desc(assignmentItems.required), asc(assignmentItems.id));
  const items: TodayItem[] = itemRows
    .filter(({ item }) => item.state !== "rerolled")
    .map(({ item, problem }) => ({
      id: item.id,
      problemId: problem.id,
      kind: item.kind as TodayItem["kind"],
      required: item.required,
      state: item.state,
      recallRating: item.recallRating,
      question: problem.question,
      topic: problem.topic,
      difficulty: problem.difficulty,
      leetcodeSlug: problem.leetcodeSlug,
    }));

  const [companion, unlockedAchievements, streaks] = await Promise.all([
    ensureCompanion(userId),
    db.select().from(achievementUnlocks).where(eq(achievementUnlocks.userId, userId)),
    getStreaks(userId, today, timezone),
  ]);
  await grantStreakInventoryIfNeeded(userId, streaks.current);
  if (streaks.best > 0) {
    await db
      .update(companionProfiles)
      .set({
        bestStreak: sql`greatest(${companionProfiles.bestStreak}, ${streaks.best})`,
        updatedAt: new Date(),
      })
      .where(eq(companionProfiles.userId, userId));
  }
  const inventory = await db
    .select()
    .from(companionInventory)
    .where(eq(companionInventory.userId, userId));
  // Re-read profile in case reconcile credited bond/treats.
  const freshCompanion = (await ensureCompanion(userId)) ?? companion;
  const pace = paceForDeadline(remaining, today, goal.targetDate, goal.maxDailyNew);
  const required = items.filter((item) => item.required);
  const completedRequired = required.filter((item) => item.state === "completed").length;
  const nextReward = STREAK_REWARDS.find((reward) => reward.days > streaks.current) ?? null;

  return {
    today,
    timezone,
    sheetTitle: active.sheetTitle,
    assignment: {
      id: assignment.id,
      rerollUsed: assignment.rerollUsed,
      complete: required.length === completedRequired,
      completedRequired,
      requiredCount: required.length,
    },
    items,
    progress: {
      total: rows.length,
      covered,
      remaining,
      percent: rows.length ? (covered / rows.length) * 100 : 0,
      targetDate: goal.targetDate,
      realisticDate: pace.required > goal.maxDailyNew ? pace.realisticDate : goal.targetDate,
      dailyNewTarget: goal.dailyNewTarget,
      maxDailyNew: goal.maxDailyNew,
      deadlineAggressive: pace.required > goal.maxDailyNew,
    },
    streak: { ...streaks, nextReward },
    companion: {
      ...freshCompanion,
      bondLevel: Math.floor(freshCompanion.bondPoints / 100) + 1,
      bondWithinLevel: freshCompanion.bondPoints % 100,
      inventory,
      catalog: COMPANION_CATALOG,
      achievements: ACHIEVEMENTS.map((achievement) => ({
        ...achievement,
        unlocked: unlockedAchievements.some(
          (row) => row.achievementKey === achievement.key,
        ),
      })),
      reconciliation,
    },
  };
}

export async function getUserToday(userId: string) {
  return getTodayData(userId);
}
