import { describe, expect, test } from "bun:test";
import type { Problem } from "@/db/schema";
import { buildCoverageAudit, normalizeTitle } from "./audit";

describe("coverage audit", () => {
  test("normalizes titles", () => {
    expect(normalizeTitle("Product-of Array Except Self!")).toBe(
      "product of array except self",
    );
  });

  test("matches canonical rows by LeetCode ID", () => {
    const audit = buildCoverageAudit([
      problem({ leetcodeId: 121, question: "Different local title" }),
    ]);

    const row = audit.rows.find((r) => r.canonical.leetcodeId === 121);
    expect(row?.status).toBe("Covered");
    expect(row?.reason).toContain("LeetCode ID");
  });

  test("classifies absent exact rows as missing", () => {
    const audit = buildCoverageAudit([]);
    const row = audit.rows.find((r) => r.canonical.leetcodeId === 226);

    expect(row?.status).toBe("Missing exact problem");
  });

  test("detects concept-covered alternate problems in the same topic", () => {
    const audit = buildCoverageAudit([
      problem({
        leetcodeId: 9999,
        question: "Invert a Binary Tree recursively",
        topic: "Binary Trees",
      }),
    ]);
    const row = audit.rows.find((r) => r.canonical.leetcodeId === 226);

    expect(row?.status).toBe("Concept covered by alternate problem");
  });
});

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
    leetcodeId: 1,
    leetcodeSlug: "two-sum",
    status: "Not Started",
    tries: 0,
    notes: null,
    updatedAt: new Date("2026-06-30T00:00:00Z"),
    ...patch,
  };
}
