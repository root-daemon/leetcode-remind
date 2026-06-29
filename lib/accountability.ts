import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { activityLog, users } from "@/db/schema";
import type { OverallStats } from "@/lib/notifications/stats";

export const GOAL_START_DATE = "2026-06-30";
export const GOAL_TARGET_DATE = "2026-08-14";
export const GOAL_START_DONE = 58;
export const DEFAULT_ACCOUNTABILITY_TZ = "Asia/Kolkata";

export type AccountabilityStatus = "ON TRACK" | "BEHIND" | "DEADLINE MISSED";

export type DoneDay = {
  date: string;
  done: number;
};

export type AccountabilitySummary = {
  status: AccountabilityStatus;
  startDate: string;
  targetDate: string;
  today: string;
  total: number;
  done: number;
  unfinished: number;
  daysLeft: number;
  totalGoalDays: number;
  elapsedDays: number;
  requiredPerDay: number;
  expectedDoneByToday: number;
  debt: number;
  surplus: number;
  todayDone: number;
  todayRemaining: number;
  lastDoneDate: string | null;
  inactivityDays: number | null;
  activeDaysLast30: number;
  missedDaysLast30: number;
  bestRunLast30: number;
  days: DoneDay[];
};

type BuildInput = {
  total: number;
  done: number;
  today: string;
  days?: DoneDay[];
  startDate?: string;
  targetDate?: string;
  startDone?: number;
};

function dayIndex(iso: string): number {
  return Math.floor(new Date(`${iso}T00:00:00Z`).getTime() / 86_400_000);
}

function shiftDay(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function daysBetween(start: string, end: string): number {
  return dayIndex(end) - dayIndex(start);
}

export function buildDayWindow(
  today: string,
  rows: DoneDay[],
  windowDays = 30,
): DoneDay[] {
  const byDay = new Map(rows.map((r) => [r.date, r.done]));
  const start = shiftDay(today, -(windowDays - 1));
  return Array.from({ length: windowDays }, (_, i) => {
    const date = shiftDay(start, i);
    return { date, done: byDay.get(date) ?? 0 };
  });
}

export function calculateAccountability(
  input: BuildInput,
): AccountabilitySummary {
  const startDate = input.startDate ?? GOAL_START_DATE;
  const targetDate = input.targetDate ?? GOAL_TARGET_DATE;
  const startDone = input.startDone ?? GOAL_START_DONE;
  const days = buildDayWindow(input.today, input.days ?? []);

  const totalGoalDays = Math.max(1, daysBetween(startDate, targetDate));
  const elapsedDays = Math.max(0, daysBetween(startDate, input.today));
  const daysLeft = Math.max(0, daysBetween(input.today, targetDate));
  const startRemaining = Math.max(0, input.total - startDone);
  const requiredPerDay = Math.ceil(startRemaining / totalGoalDays);

  const expectedDoneByToday = Math.min(
    input.total,
    startDone + requiredPerDay * elapsedDays,
  );
  const debt = Math.max(0, expectedDoneByToday - input.done);
  const surplus = Math.max(0, input.done - expectedDoneByToday);
  const unfinished = Math.max(0, input.total - input.done);
  const todayDone = days.at(-1)?.done ?? 0;
  const todayRemaining = Math.max(0, requiredPerDay - todayDone);
  const lastDoneDate = [...days].reverse().find((d) => d.done > 0)?.date ?? null;
  const inactivityDays = lastDoneDate
    ? Math.max(0, daysBetween(lastDoneDate, input.today))
    : null;
  const activeDaysLast30 = days.filter((d) => d.done > 0).length;
  const missedDaysLast30 = days.length - activeDaysLast30;

  let bestRunLast30 = 0;
  let run = 0;
  for (const d of days) {
    if (d.done > 0) {
      run += 1;
      bestRunLast30 = Math.max(bestRunLast30, run);
    } else {
      run = 0;
    }
  }

  let status: AccountabilityStatus = "ON TRACK";
  if (unfinished > 0 && daysLeft === 0 && input.today > targetDate) {
    status = "DEADLINE MISSED";
  } else if (debt > 0 || todayRemaining > 0) {
    status = "BEHIND";
  }

  return {
    status,
    startDate,
    targetDate,
    today: input.today,
    total: input.total,
    done: input.done,
    unfinished,
    daysLeft,
    totalGoalDays,
    elapsedDays,
    requiredPerDay,
    expectedDoneByToday,
    debt,
    surplus,
    todayDone,
    todayRemaining,
    lastDoneDate,
    inactivityDays,
    activeDaysLast30,
    missedDaysLast30,
    bestRunLast30,
    days,
  };
}

export async function getUserTimezone(userId: string): Promise<string> {
  const [u] = await db
    .select({ tz: users.timezone })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return u?.tz ?? DEFAULT_ACCOUNTABILITY_TZ;
}

export function todayInTz(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export async function getAccountabilitySummary(
  userId: string,
  overall: OverallStats,
): Promise<AccountabilitySummary> {
  const tz = await getUserTimezone(userId);
  const today = todayInTz(tz);
  const since = new Date(`${shiftDay(today, -29)}T00:00:00Z`);
  const tzLiteral = `'${tz.replace(/'/g, "''")}'`;
  const dayExpr = sql<string>`to_char(${activityLog.occurredAt} AT TIME ZONE ${sql.raw(tzLiteral)}, 'YYYY-MM-DD')`;

  const rows = await db
    .select({
      date: dayExpr,
      done: sql<number>`count(*)::int`,
    })
    .from(activityLog)
    .where(
      and(
        eq(activityLog.userId, userId),
        gte(activityLog.occurredAt, since),
        sql`lower(${activityLog.toStatus}) = 'done'`,
      ),
    )
    .groupBy(dayExpr);

  return calculateAccountability({
    total: overall.total,
    done: overall.done,
    today,
    days: rows.map((r) => ({ date: r.date, done: Number(r.done) })),
  });
}
