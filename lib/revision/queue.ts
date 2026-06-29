import { and, asc, eq, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  problems,
  reviewEvents,
  reviewItems,
  type Problem,
  type ReviewItem,
} from "@/db/schema";
import { buildCoverageAudit, type CoverageSummary } from "@/lib/canonical-lists/audit";
import { scheduleReview, type RecallRating } from "./sm2";

export type NewProblemPick = {
  problem: Problem;
  reason: string;
};

export type RevisionQueue = {
  reviews: ReviewItem[];
  newProblems: NewProblemPick[];
  coverage: CoverageSummary;
};

export type RevisionTopic = {
  topic: string;
  total: number;
  done: number;
  unfinished: number;
  dueReviews: number;
  overdueReviews: number;
  canonicalTotal: number;
  canonicalMissing: number;
  health: "weak" | "review" | "healthy";
  concepts: ReviewItem[];
};

const REVIEW_LIMIT = 3;
const NEW_LIMIT = 5;

export async function getRevisionQueue(
  userId: string,
  sheetSourceId: number,
): Promise<RevisionQueue> {
  const allProblems = await getActiveProblems(sheetSourceId);
  await ensureReviewItems(userId, allProblems);
  const coverage = buildCoverageAudit(allProblems);
  const now = new Date();

  const reviews = await db
    .select()
    .from(reviewItems)
    .where(
      and(
        eq(reviewItems.userId, userId),
        eq(reviewItems.suspended, false),
        lte(reviewItems.dueDate, now),
      ),
    )
    .orderBy(
      asc(reviewItems.dueDate),
      asc(reviewItems.ease),
      asc(reviewItems.repetitions),
    )
    .limit(REVIEW_LIMIT);

  return {
    reviews,
    newProblems: pickNewProblems(allProblems, coverage).slice(0, NEW_LIMIT),
    coverage,
  };
}

export async function getRevisionMap(
  userId: string,
  sheetSourceId: number,
): Promise<{ topics: RevisionTopic[]; coverage: CoverageSummary }> {
  const allProblems = await getActiveProblems(sheetSourceId);
  await ensureReviewItems(userId, allProblems);
  const coverage = buildCoverageAudit(allProblems);
  const now = new Date();
  const items = await db
    .select()
    .from(reviewItems)
    .where(and(eq(reviewItems.userId, userId), eq(reviewItems.suspended, false)));

  const byTopic = new Map<string, RevisionTopic>();
  for (const problem of allProblems) {
    const topic = problem.topic ?? "Uncategorized";
    const row =
      byTopic.get(topic) ??
      {
        topic,
        total: 0,
        done: 0,
        unfinished: 0,
        dueReviews: 0,
        overdueReviews: 0,
        canonicalTotal: 0,
        canonicalMissing: 0,
        health: "healthy" as const,
        concepts: [],
      };
    row.total += 1;
    if (isDone(problem)) row.done += 1;
    else row.unfinished += 1;
    byTopic.set(topic, row);
  }

  for (const item of items) {
    const topic = item.topic ?? "Uncategorized";
    const row = byTopic.get(topic);
    if (!row) continue;
    if (item.dueDate <= now) row.dueReviews += 1;
    if (item.dueDate < startOfToday(now)) row.overdueReviews += 1;
    if (item.itemType === "concept") row.concepts.push(item);
  }

  for (const row of coverage.rows) {
    const topic = row.canonical.topic;
    const topicRow = byTopic.get(topic);
    if (!topicRow) continue;
    topicRow.canonicalTotal += 1;
    if (row.status === "Missing exact problem") topicRow.canonicalMissing += 1;
  }

  const topics = [...byTopic.values()].map((row) => ({
    ...row,
    health:
      row.overdueReviews > 0 || row.canonicalMissing > 3
        ? ("review" as const)
        : row.done / Math.max(1, row.total) < 0.35
          ? ("weak" as const)
          : ("healthy" as const),
  }));

  return { topics, coverage };
}

export async function applyReviewRating(
  userId: string,
  reviewItemId: number,
  rating: RecallRating,
) {
  const [item] = await db
    .select()
    .from(reviewItems)
    .where(and(eq(reviewItems.id, reviewItemId), eq(reviewItems.userId, userId)))
    .limit(1);
  if (!item) return null;

  const next = scheduleReview(
    {
      dueDate: item.dueDate,
      intervalDays: item.intervalDays,
      ease: item.ease,
      repetitions: item.repetitions,
      lapses: item.lapses,
    },
    rating,
  );

  await db.insert(reviewEvents).values({
    reviewItemId,
    userId,
    rating,
    previousDueDate: next.previousDueDate,
    nextDueDate: next.dueDate,
    previousIntervalDays: next.previousIntervalDays,
    nextIntervalDays: next.intervalDays,
  });

  const [updated] = await db
    .update(reviewItems)
    .set({
      dueDate: next.dueDate,
      intervalDays: next.intervalDays,
      ease: next.ease,
      repetitions: next.repetitions,
      lapses: next.lapses,
      updatedAt: new Date(),
    })
    .where(eq(reviewItems.id, reviewItemId))
    .returning();

  return updated;
}

export function rankDueReviewsForTest(items: ReviewItem[]): ReviewItem[] {
  return [...items].sort(
    (a, b) =>
      a.dueDate.getTime() - b.dueDate.getTime() ||
      a.ease - b.ease ||
      b.lapses - a.lapses,
  );
}

export function pickNewProblems(
  allProblems: Problem[],
  coverage: CoverageSummary,
): NewProblemPick[] {
  const missingIds = new Set(
    coverage.rows
      .filter((r) => r.status === "Missing exact problem")
      .map((r) => r.canonical.leetcodeId),
  );
  const topicStats = new Map<string, { total: number; done: number }>();
  for (const p of allProblems) {
    const topic = p.topic ?? "Uncategorized";
    const cur = topicStats.get(topic) ?? { total: 0, done: 0 };
    cur.total += 1;
    if (isDone(p)) cur.done += 1;
    topicStats.set(topic, cur);
  }

  return allProblems
    .filter((p) => !isDone(p))
    .map((problem) => {
      const stats = topicStats.get(problem.topic ?? "Uncategorized");
      const pct = stats ? stats.done / Math.max(1, stats.total) : 0;
      const isGap = problem.leetcodeId != null && missingIds.has(problem.leetcodeId);
      return {
        problem,
        reason: isGap
          ? "canonical gap"
          : pct < 0.35
            ? "weak topic"
            : "deadline pace",
        score: (isGap ? -2 : 0) + pct,
      };
    })
    .sort((a, b) => a.score - b.score || a.problem.sheetRowIndex - b.problem.sheetRowIndex)
    .map(({ problem, reason }) => ({ problem, reason }));
}

async function getActiveProblems(sheetSourceId: number) {
  return db
    .select()
    .from(problems)
    .where(eq(problems.sheetSourceId, sheetSourceId))
    .orderBy(asc(problems.sheetRowIndex));
}

async function ensureReviewItems(userId: string, rows: Problem[]) {
  const doneProblems = rows.filter(isDone);
  if (doneProblems.length > 0) {
    await db
      .insert(reviewItems)
      .values(
        doneProblems.map((p) => ({
          userId,
          problemId: p.id,
          itemType: "problem",
          topic: p.topic,
          title: p.question,
          dueDate: new Date(),
        })),
      )
      .onConflictDoNothing();
  }

  const solvedTopics = new Map<string, number>();
  for (const problem of doneProblems) {
    if (!problem.topic) continue;
    solvedTopics.set(problem.topic, (solvedTopics.get(problem.topic) ?? 0) + 1);
  }
  const concepts = [...solvedTopics.entries()]
    .filter(([, count]) => count > 0)
    .map(([topic]) => ({
      userId,
      itemType: "concept",
      topic,
      title: `${topic} core patterns`,
      dueDate: new Date(),
    }));
  if (concepts.length > 0) {
    await db.insert(reviewItems).values(concepts).onConflictDoNothing();
  }
}

function isDone(problem: Pick<Problem, "status">) {
  return (problem.status ?? "").trim().toLowerCase() === "done";
}

function startOfToday(now: Date) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
