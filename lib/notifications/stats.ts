import { and, eq, gte } from "drizzle-orm";
import { db } from "@/db";
import { activityLog, problems, sheetSources } from "@/db/schema";

export type TopicStat = {
  topic: string;
  total: number;
  done: number;
  inProgress: number;
  revisit: number;
  notStarted: number;
  percentDone: number;
};

export type OverallStats = {
  total: number;
  done: number;
  inProgress: number;
  revisit: number;
  notStarted: number;
  percentDone: number;
};

export async function getOverallStats(
  sheetSourceId: number,
): Promise<OverallStats> {
  const rows = await db
    .select({ status: problems.status })
    .from(problems)
    .where(eq(problems.sheetSourceId, sheetSourceId));
  return aggregate(rows.map((r) => r.status));
}

export async function getTopicStats(
  sheetSourceId: number,
): Promise<TopicStat[]> {
  const rows = await db
    .select({ topic: problems.topic, status: problems.status })
    .from(problems)
    .where(eq(problems.sheetSourceId, sheetSourceId));
  const byTopic = new Map<string, string[]>();
  for (const r of rows) {
    const t = r.topic ?? "Uncategorized";
    if (!byTopic.has(t)) byTopic.set(t, []);
    byTopic.get(t)!.push(r.status);
  }
  return [...byTopic.entries()]
    .map(([topic, statuses]) => ({ topic, ...aggregate(statuses) }))
    .sort((a, b) => a.percentDone - b.percentDone);
}

function aggregate(statuses: string[]) {
  let done = 0,
    inProgress = 0,
    revisit = 0,
    notStarted = 0;
  for (const s of statuses) {
    const n = (s ?? "").toLowerCase();
    if (n === "done") done++;
    else if (n === "in progress") inProgress++;
    else if (n === "revisit") revisit++;
    else notStarted++;
  }
  const total = statuses.length;
  return {
    total,
    done,
    inProgress,
    revisit,
    notStarted,
    percentDone: total ? (done / total) * 100 : 0,
  };
}

export async function getRevisitProblems(
  sheetSourceId: number,
  limit = 5,
) {
  return db
    .select()
    .from(problems)
    .where(
      and(
        eq(problems.sheetSourceId, sheetSourceId),
        eq(problems.status, "Revisit"),
      ),
    )
    .limit(limit);
}

export async function getNextUpProblems(
  sheetSourceId: number,
  limit = 5,
) {
  // Topic with the lowest completion %; pick "Not Started" rows from it.
  const topicStats = await getTopicStats(sheetSourceId);
  const target = topicStats.find((t) => t.total > 0)?.topic;
  if (!target) return [];
  return db
    .select()
    .from(problems)
    .where(
      and(
        eq(problems.sheetSourceId, sheetSourceId),
        eq(problems.topic, target),
        eq(problems.status, "Not Started"),
      ),
    )
    .limit(limit);
}

export async function getStreak(userId: string): Promise<number> {
  // Streak = consecutive days back from today with ≥1 activity row.
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - 60);
  const rows = await db
    .select({ occurredAt: activityLog.occurredAt })
    .from(activityLog)
    .where(
      and(
        eq(activityLog.userId, userId),
        gte(activityLog.occurredAt, since),
      ),
    );
  const days = new Set(
    rows.map((r) => r.occurredAt.toISOString().slice(0, 10)),
  );
  let streak = 0;
  const d = new Date();
  for (;;) {
    const key = d.toISOString().slice(0, 10);
    if (days.has(key)) {
      streak++;
      d.setUTCDate(d.getUTCDate() - 1);
    } else break;
  }
  return streak;
}

export async function getActiveSheetForUser(userId: string) {
  const [src] = await db
    .select()
    .from(sheetSources)
    .where(
      and(eq(sheetSources.userId, userId), eq(sheetSources.isActive, true)),
    )
    .limit(1);
  return src ?? null;
}
