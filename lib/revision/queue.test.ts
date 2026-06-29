import { describe, expect, test } from "bun:test";
import type { Problem, ReviewItem } from "@/db/schema";
import { buildCoverageAudit } from "@/lib/canonical-lists/audit";
import { pickNewProblems, rankDueReviewsForTest } from "./queue";

describe("revision queue helpers", () => {
  test("overdue low-ease reviews rank first", () => {
    const ranked = rankDueReviewsForTest([
      review({ id: 1, dueDate: new Date("2026-07-02"), ease: 250 }),
      review({ id: 2, dueDate: new Date("2026-06-29"), ease: 250 }),
      review({ id: 3, dueDate: new Date("2026-06-29"), ease: 180 }),
    ]);

    expect(ranked.map((r) => r.id)).toEqual([3, 2, 1]);
  });

  test("new picks exclude done problems and can be capped to five", () => {
    const rows = Array.from({ length: 8 }, (_, i) =>
      problem({
        id: i + 1,
        sheetRowIndex: i + 1,
        question: `Problem ${i + 1}`,
        status: i === 0 ? "Done" : "Not Started",
      }),
    );
    const picks = pickNewProblems(rows, buildCoverageAudit(rows)).slice(0, 5);

    expect(picks).toHaveLength(5);
    expect(picks.some((p) => p.problem.status === "Done")).toBe(false);
  });
});

function review(patch: Partial<ReviewItem>): ReviewItem {
  return {
    id: 1,
    userId: "u1",
    problemId: null,
    itemType: "concept",
    topic: "Arrays & Hashing",
    title: "Arrays & Hashing core patterns",
    dueDate: new Date("2026-06-30"),
    intervalDays: 0,
    ease: 250,
    repetitions: 0,
    lapses: 0,
    suspended: false,
    createdAt: new Date("2026-06-30"),
    updatedAt: new Date("2026-06-30"),
    ...patch,
  };
}

function problem(patch: Partial<Problem>): Problem {
  return {
    id: 1,
    sheetSourceId: 1,
    sheetRowIndex: 1,
    problemNumber: 1,
    topic: "Arrays & Hashing",
    question: "Two Sum",
    whyItMatters: null,
    pattern: null,
    difficulty: "Easy",
    rawLink: null,
    leetcodeId: null,
    leetcodeSlug: null,
    status: "Not Started",
    tries: 0,
    notes: null,
    updatedAt: new Date("2026-06-30T00:00:00Z"),
    ...patch,
  };
}
