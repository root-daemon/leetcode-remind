import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { problems, topics, type Problem } from "@/db/schema";

export type RoadmapSection = {
  topic: string;
  ordering: number;
  problems: Problem[];
  total: number;
  done: number;
  covered: number;
  inProgress: number;
  revisit: number;
  notStarted: number;
  percentDone: number;
  percentCovered: number;
};

export async function getRoadmap(
  sheetSourceId: number,
): Promise<RoadmapSection[]> {
  const [allProblems, allTopics] = await Promise.all([
    db
      .select()
      .from(problems)
      .where(eq(problems.sheetSourceId, sheetSourceId))
      .orderBy(asc(problems.sheetRowIndex)),
    db
      .select()
      .from(topics)
      .where(eq(topics.sheetSourceId, sheetSourceId)),
  ]);

  // Use first-seen sheet_row_index per topic to determine display order — this
  // mirrors the Excel sheet's section sequence regardless of topics.ordering.
  const seenAt = new Map<string, number>();
  const grouped = new Map<string, Problem[]>();
  for (const p of allProblems) {
    const t = p.topic ?? "Uncategorized";
    if (!seenAt.has(t)) seenAt.set(t, p.sheetRowIndex);
    if (!grouped.has(t)) grouped.set(t, []);
    grouped.get(t)!.push(p);
  }

  const topicOrdering = new Map(allTopics.map((t) => [t.name, t.ordering]));

  const sections: RoadmapSection[] = [];
  for (const [topic, rows] of grouped) {
    let done = 0;
    let inProgress = 0;
    let revisit = 0;
    let notStarted = 0;
    for (const r of rows) {
      const s = (r.status ?? "").toLowerCase();
      if (s === "done") done++;
      else if (s === "in progress") inProgress++;
      else if (s === "revisit") revisit++;
      else notStarted++;
    }
    sections.push({
      topic,
      ordering: topicOrdering.get(topic) ?? seenAt.get(topic) ?? 9999,
      problems: rows,
      total: rows.length,
      done,
      covered: done + revisit,
      inProgress,
      revisit,
      notStarted,
      percentDone: rows.length ? (done / rows.length) * 100 : 0,
      percentCovered: rows.length ? ((done + revisit) / rows.length) * 100 : 0,
    });
  }

  // Sort by the first sheet_row_index seen — matches the Excel ordering.
  sections.sort(
    (a, b) => (seenAt.get(a.topic) ?? 0) - (seenAt.get(b.topic) ?? 0),
  );
  return sections;
}

export function slugifyTopic(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
