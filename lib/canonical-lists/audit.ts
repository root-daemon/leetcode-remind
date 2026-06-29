import type { Problem } from "@/db/schema";
import { canonicalLists, type CanonicalProblemSnapshot } from "./data";

export type CoverageStatus =
  | "Covered"
  | "Concept covered by alternate problem"
  | "Missing exact problem";

export type CoverageRow = {
  canonical: CanonicalProblemSnapshot;
  status: CoverageStatus;
  matchedProblem: Problem | null;
  sourceLists: string[];
  reason: string;
};

export type CoverageSummary = {
  total: number;
  covered: number;
  conceptCovered: number;
  missing: number;
  rows: CoverageRow[];
};

export type ListCoverageSummary = CoverageSummary & {
  listKey: string;
  listName: string;
  sourceUrl: string;
  version: string;
  topics: TopicCoverageSummary[];
};

export type TopicCoverageSummary = {
  topic: string;
  total: number;
  covered: number;
  conceptCovered: number;
  missing: number;
  rows: CoverageRow[];
};

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "the",
  "of",
  "in",
  "to",
  "from",
  "with",
  "ii",
  "iii",
]);

export function normalizeTitle(value: string | null | undefined): string {
  return (value ?? "")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function tokens(value: string) {
  return normalizeTitle(value)
    .split(" ")
    .filter((t) => t.length > 2 && !STOP_WORDS.has(t));
}

export function buildCoverageAudit(problems: Problem[]): CoverageSummary {
  const index = buildProblemIndex(problems);

  const sourceById = new Map<number, string[]>();
  const canonicalById = new Map<number, CanonicalProblemSnapshot>();
  for (const list of canonicalLists) {
    for (const problem of list.problems) {
      canonicalById.set(problem.leetcodeId, problem);
      const sources = sourceById.get(problem.leetcodeId) ?? [];
      sources.push(list.name);
      sourceById.set(problem.leetcodeId, sources);
    }
  }

  const rows = [...canonicalById.values()]
    .map((canonical) => {
      return evaluateCoverage(
        canonical,
        sourceById.get(canonical.leetcodeId) ?? [],
        problems,
        index,
      );
    })
    .sort((a, b) => {
      const statusRank = {
        "Missing exact problem": 0,
        "Concept covered by alternate problem": 1,
        Covered: 2,
      };
      return (
        statusRank[a.status] - statusRank[b.status] ||
        a.canonical.topic.localeCompare(b.canonical.topic) ||
        a.canonical.title.localeCompare(b.canonical.title)
      );
    });

  return {
    total: rows.length,
    covered: rows.filter((r) => r.status === "Covered").length,
    conceptCovered: rows.filter(
      (r) => r.status === "Concept covered by alternate problem",
    ).length,
    missing: rows.filter((r) => r.status === "Missing exact problem").length,
    rows,
  };
}

export function buildListCoverageAudits(
  problems: Problem[],
): ListCoverageSummary[] {
  const index = buildProblemIndex(problems);
  return canonicalLists.map((list) => {
    const rows = list.problems
      .map((canonical) =>
        evaluateCoverage(canonical, [list.name], problems, index),
      )
      .sort(
        (a, b) =>
          a.canonical.topic.localeCompare(b.canonical.topic) ||
          a.canonical.title.localeCompare(b.canonical.title),
      );
    const topics = groupTopics(rows);
    return {
      listKey: list.key,
      listName: list.name,
      sourceUrl: list.sourceUrl,
      version: list.version,
      total: rows.length,
      covered: rows.filter((r) => r.status === "Covered").length,
      conceptCovered: rows.filter(
        (r) => r.status === "Concept covered by alternate problem",
      ).length,
      missing: rows.filter((r) => r.status === "Missing exact problem").length,
      rows,
      topics,
    };
  });
}

function buildProblemIndex(problems: Problem[]) {
  const byId = new Map<number, Problem>();
  const bySlug = new Map<string, Problem>();
  const byTitle = new Map<string, Problem>();
  for (const p of problems) {
    if (p.leetcodeId != null) byId.set(p.leetcodeId, p);
    if (p.leetcodeSlug) bySlug.set(p.leetcodeSlug, p);
    byTitle.set(normalizeTitle(p.question), p);
  }
  return { byId, bySlug, byTitle };
}

function evaluateCoverage(
  canonical: CanonicalProblemSnapshot,
  sourceLists: string[],
  problems: Problem[],
  index: ReturnType<typeof buildProblemIndex>,
): CoverageRow {
  const exact =
    index.byId.get(canonical.leetcodeId) ??
    index.bySlug.get(canonical.slug) ??
    index.byTitle.get(normalizeTitle(canonical.title)) ??
    null;
  if (exact) {
    return {
      canonical,
      status: "Covered",
      matchedProblem: exact,
      sourceLists,
      reason: `Matched ${exact.leetcodeId === canonical.leetcodeId ? "LeetCode ID" : "slug/title"}`,
    };
  }

  const concept = findConceptMatch(canonical, problems);
  if (concept) {
    return {
      canonical,
      status: "Concept covered by alternate problem",
      matchedProblem: concept,
      sourceLists,
      reason: `Topic/pattern overlap with "${concept.question}"`,
    };
  }

  return {
    canonical,
    status: "Missing exact problem",
    matchedProblem: null,
    sourceLists,
    reason: "No exact ID/slug/title match in the active tracker",
  };
}

function groupTopics(rows: CoverageRow[]): TopicCoverageSummary[] {
  const byTopic = new Map<string, CoverageRow[]>();
  for (const row of rows) {
    const cur = byTopic.get(row.canonical.topic) ?? [];
    cur.push(row);
    byTopic.set(row.canonical.topic, cur);
  }
  return [...byTopic.entries()].map(([topic, topicRows]) => ({
    topic,
    total: topicRows.length,
    covered: topicRows.filter((r) => r.status === "Covered").length,
    conceptCovered: topicRows.filter(
      (r) => r.status === "Concept covered by alternate problem",
    ).length,
    missing: topicRows.filter((r) => r.status === "Missing exact problem")
      .length,
    rows: topicRows,
  }));
}

function findConceptMatch(
  canonical: CanonicalProblemSnapshot,
  problems: Problem[],
): Problem | null {
  const canonicalTokens = new Set(tokens(canonical.title));
  if (canonicalTokens.size === 0) return null;

  let best: { problem: Problem; score: number } | null = null;
  for (const problem of problems) {
    if ((problem.topic ?? "") !== canonical.topic) continue;
    const haystack = `${problem.question} ${problem.pattern ?? ""}`;
    const problemTokens = new Set(tokens(haystack));
    let overlap = 0;
    for (const t of canonicalTokens) {
      if (problemTokens.has(t)) overlap++;
    }
    const score = overlap / canonicalTokens.size;
    if (score >= 0.6 && (!best || score > best.score)) {
      best = { problem, score };
    }
  }
  return best?.problem ?? null;
}
