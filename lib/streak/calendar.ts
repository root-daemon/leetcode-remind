import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { activityLog, rewardEvents, users } from "@/db/schema";

export type DailyActivity = {
  date: string; // YYYY-MM-DD in user's timezone
  count: number; // all status changes, retained for the Insights activity chart
  done: number; // distinct problems moved to Done on this day
};

export type CalendarData = {
  timezone: string;
  today: string; // YYYY-MM-DD in user's tz
  start: string; // first day shown
  end: string; // last day shown (= today)
  days: DailyActivity[]; // sorted ascending, one per day in [start, end]
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  totalActions: number;
  totalProblemsDone: number;
};

const DEFAULT_TZ = "Asia/Kolkata";

async function getUserTimezone(userId: string): Promise<string> {
  const [u] = await db
    .select({ tz: users.timezone })
    .from(users)
    .where(eq(users.id, userId))
    .limit(1);
  return u?.tz ?? DEFAULT_TZ;
}

function shiftDay(iso: string, deltaDays: number): string {
  // iso is YYYY-MM-DD; treat as UTC midnight to avoid TZ drift.
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function todayInTz(tz: string): string {
  // en-CA gives YYYY-MM-DD which is exactly what we want.
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

/**
 * Build a year-window heatmap and streak summary for the user, in their tz.
 * `windowDays` controls how many days of history are returned (default 371 so
 * the grid covers ~53 full weeks).
 */
export async function getCalendarData(
  userId: string,
  windowDays = 371,
): Promise<CalendarData> {
  const tz = await getUserTimezone(userId);
  const end = todayInTz(tz);
  const start = shiftDay(end, -(windowDays - 1));

  // Pull all activity_log rows in the window, bucket per local day.
  const since = new Date(`${start}T00:00:00Z`);
  // tz comes from the DB or a server-side default — inline as a literal so
  // both SELECT and GROUP BY share the exact same expression (drizzle would
  // otherwise emit two distinct parameter placeholders and Postgres complains).
  const tzLiteral = `'${tz.replace(/'/g, "''")}'`;
  const dayExpr = sql<string>`to_char(${activityLog.occurredAt} AT TIME ZONE ${sql.raw(tzLiteral)}, 'YYYY-MM-DD')`;
  const rewardDayExpr = sql<string>`to_char(${rewardEvents.occurredAt} AT TIME ZONE ${sql.raw(tzLiteral)}, 'YYYY-MM-DD')`;
  const [actionRows, doneRows, streakRows] = await Promise.all([
    db
      .select({ day: dayExpr, count: sql<number>`count(*)::int` })
      .from(activityLog)
      .where(and(eq(activityLog.userId, userId), gte(activityLog.occurredAt, since)))
      .groupBy(dayExpr),
    db
      .select({
        day: dayExpr,
        count: sql<number>`count(distinct ${activityLog.problemId})::int`,
      })
      .from(activityLog)
      .where(
        and(
          eq(activityLog.userId, userId),
          gte(activityLog.occurredAt, since),
          sql`lower(${activityLog.toStatus}) = 'done'`,
        ),
      )
      .groupBy(dayExpr),
    db
      .select({ day: rewardDayExpr })
      .from(rewardEvents)
      .where(
        and(
          eq(rewardEvents.userId, userId),
          eq(rewardEvents.eventType, "daily_complete"),
          gte(rewardEvents.occurredAt, since),
        ),
      )
      .groupBy(rewardDayExpr),
  ]);

  const byDay = new Map<string, number>();
  let totalActions = 0;
  for (const r of actionRows) {
    const n = Number(r.count);
    byDay.set(r.day, n);
    totalActions += n;
  }

  const doneByDay = new Map<string, number>();
  let totalProblemsDone = 0;
  for (const r of doneRows) {
    const n = Number(r.count);
    doneByDay.set(r.day, n);
    totalProblemsDone += n;
  }

  const days: DailyActivity[] = [];
  for (let i = 0; i < windowDays; i++) {
    const d = shiftDay(start, i);
    days.push({
      date: d,
      count: byDay.get(d) ?? 0,
      done: doneByDay.get(d) ?? 0,
    });
  }

  // Streaks are based on full daily-set completion, not raw status toggles.
  const qualifiedDays = new Set(streakRows.map((row) => row.day));
  let currentStreak = 0;
  const streakStart = qualifiedDays.has(end) ? days.length - 1 : days.length - 2;
  for (let i = streakStart; i >= 0; i--) {
    if (qualifiedDays.has(days[i].date)) currentStreak++;
    else break;
  }
  let longestStreak = 0;
  let run = 0;
  for (const d of days) {
    if (qualifiedDays.has(d.date)) {
      run++;
      if (run > longestStreak) longestStreak = run;
    } else {
      run = 0;
    }
  }
  const totalActiveDays = days.filter((d) => qualifiedDays.has(d.date)).length;

  return {
    timezone: tz,
    today: end,
    start,
    end,
    days,
    currentStreak,
    longestStreak,
    totalActiveDays,
    totalActions,
    totalProblemsDone,
  };
}
