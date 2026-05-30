import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "@/db";
import { activityLog, problems, users } from "@/db/schema";
import { getOverallStats } from "@/lib/notifications/stats";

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
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function todayInTz(tz: string): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export type ProgressPoint = {
  date: string; // YYYY-MM-DD in user's tz
  solved: number; // cumulative # of problems Done by end of this day
};

/**
 * Cumulative "Done" count over time, one point per day in the window.
 *
 * `activity_log` only records changes since tracking began — problems already
 * Done at import time have no row. Summing deltas forward from zero would
 * therefore undercount and the line's endpoint would disagree with the
 * "Done X/Y" stat card. So we anchor the endpoint to the *current* done total
 * (getOverallStats) and walk backwards subtracting each day's net delta.
 */
export async function getCumulativeProgress(
  userId: string,
  sheetSourceId: number,
  windowDays = 90,
): Promise<ProgressPoint[]> {
  const tz = await getUserTimezone(userId);
  const end = todayInTz(tz);
  const start = shiftDay(end, -(windowDays - 1));
  const since = new Date(`${start}T00:00:00Z`);

  // Inline tz as a literal so SELECT and GROUP BY share the exact expression
  // (matches lib/streak/calendar.ts).
  const tzLiteral = `'${tz.replace(/'/g, "''")}'`;
  const dayExpr = sql<string>`to_char(${activityLog.occurredAt} AT TIME ZONE ${sql.raw(tzLiteral)}, 'YYYY-MM-DD')`;

  // Net "done" delta per day: +1 when a problem becomes Done, -1 when it
  // leaves Done. Round-trips (done->revisit->done) net to zero.
  const deltaExpr = sql<number>`sum(
    case when lower(${activityLog.toStatus}) = 'done' then 1
         when lower(${activityLog.fromStatus}) = 'done' then -1
         else 0 end
  )::int`;

  const rows = await db
    .select({ day: dayExpr, delta: deltaExpr })
    .from(activityLog)
    .innerJoin(problems, eq(activityLog.problemId, problems.id))
    .where(
      and(
        eq(activityLog.userId, userId),
        eq(problems.sheetSourceId, sheetSourceId),
        gte(activityLog.occurredAt, since),
      ),
    )
    .groupBy(dayExpr);

  const deltaByDay = new Map<string, number>();
  for (const r of rows) deltaByDay.set(r.day, Number(r.delta));

  const overall = await getOverallStats(sheetSourceId);

  // Walk backwards from today, anchoring the last point to the real total.
  const points: ProgressPoint[] = [];
  let running = overall.done;
  for (let i = 0; i < windowDays; i++) {
    const d = shiftDay(end, -i);
    points.push({ date: d, solved: Math.max(0, running) });
    running -= deltaByDay.get(d) ?? 0;
  }
  return points.reverse();
}

export type DifficultyStat = {
  difficulty: "Easy" | "Medium" | "Hard" | "Unknown";
  total: number;
  done: number;
};

const DIFFICULTY_ORDER: DifficultyStat["difficulty"][] = [
  "Easy",
  "Medium",
  "Hard",
  "Unknown",
];

function normalizeDifficulty(value: string | null): DifficultyStat["difficulty"] {
  const v = (value ?? "").trim().toLowerCase();
  if (v === "easy") return "Easy";
  if (v === "medium") return "Medium";
  if (v === "hard") return "Hard";
  return "Unknown";
}

/** Count of problems by normalized difficulty, with how many are Done. */
export async function getDifficultyStats(
  sheetSourceId: number,
): Promise<DifficultyStat[]> {
  const rows = await db
    .select({ difficulty: problems.difficulty, status: problems.status })
    .from(problems)
    .where(eq(problems.sheetSourceId, sheetSourceId));

  const buckets = new Map<DifficultyStat["difficulty"], { total: number; done: number }>();
  for (const key of DIFFICULTY_ORDER) buckets.set(key, { total: 0, done: 0 });

  for (const r of rows) {
    const key = normalizeDifficulty(r.difficulty);
    const b = buckets.get(key)!;
    b.total++;
    if ((r.status ?? "").trim().toLowerCase() === "done") b.done++;
  }

  return DIFFICULTY_ORDER.map((difficulty) => ({
    difficulty,
    ...buckets.get(difficulty)!,
  })).filter((b) => b.total > 0);
}
