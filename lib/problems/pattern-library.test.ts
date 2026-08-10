import { describe, expect, test } from "bun:test";
import type { Problem } from "@/db/schema";
import {
  buildPatternLibrary,
  classifyPattern,
  filterPatternSections,
  isCoveredStatus,
} from "./pattern-library";

describe("pattern library", () => {
  test("includes Done and Revisit case-insensitively", () => {
    expect(isCoveredStatus("Done")).toBe(true);
    expect(isCoveredStatus(" revisit ")).toBe(true);
    expect(isCoveredStatus("In Progress")).toBe(false);
    expect(isCoveredStatus("Not Started")).toBe(false);
  });

  test("prefers the most specific pattern alias", () => {
    expect(classifyPattern({ pattern: "Monotonic Stack + indices", topic: "Stack" })?.id).toBe(
      "monotonic-stack",
    );
  });

  test("uses topic context to disambiguate broad BFS and DFS labels", () => {
    expect(classifyPattern({ pattern: "BFS", topic: "Trees" })?.id).toBe("tree-bfs");
    expect(classifyPattern({ pattern: "DFS", topic: "Graphs" })?.id).toBe("graph-traversal");
  });

  test("falls back to topic only when pattern is blank", () => {
    expect(classifyPattern({ pattern: null, topic: "Sliding Window" })?.id).toBe(
      "sliding-window",
    );
    expect(classifyPattern({ pattern: "Custom invariant", topic: "Sliding Window" })).toBeNull();
  });

  test("groups covered rows deterministically and preserves duplicate titles", () => {
    const library = buildPatternLibrary([
      problem({ id: 4, sheetRowIndex: 9, question: "Duplicate", status: "Revisit", pattern: "Hash Map" }),
      problem({ id: 2, sheetRowIndex: 4, question: "Duplicate", status: "Done", pattern: "Hash Map" }),
      problem({ id: 3, sheetRowIndex: 6, question: "Ignored", status: "In Progress", pattern: "Hash Map" }),
      problem({ id: 5, sheetRowIndex: 10, question: "Window", status: "Done", pattern: null, topic: "Sliding Window" }),
    ]);

    expect(library.total).toBe(3);
    expect(library.done).toBe(2);
    expect(library.revisit).toBe(1);
    expect(library.patternCount).toBe(2);
    expect(library.sections.map((section) => section.category.id)).toEqual([
      "arrays-hashing",
      "sliding-window",
    ]);
    expect(library.sections[0].patterns[0].problems.map((row) => row.id)).toEqual([2, 4]);
  });

  test("keeps unknown labels in Other patterns without a generated definition", () => {
    const library = buildPatternLibrary([
      problem({ pattern: "Custom invariant", topic: "Arrays", notes: null, whyItMatters: null }),
    ]);
    const other = library.sections[0];
    expect(other.category.id).toBe("other-patterns");
    expect(other.patterns[0].title).toBe("Custom invariant");
    expect(other.patterns[0].definition).toBeNull();
  });

  test("filters problem context, difficulty, and status", () => {
    const library = buildPatternLibrary([
      problem({ id: 1, question: "First", difficulty: "Easy", status: "Done", notes: "Remember complement lookup" }),
      problem({ id: 2, question: "Second", difficulty: "Hard", status: "Revisit", whyItMatters: "Interview favorite" }),
    ]);

    expect(filterPatternSections(library.sections, { query: "interview favorite" })[0].patterns[0].problems.map((row) => row.id)).toEqual([2]);
    expect(filterPatternSections(library.sections, { difficulty: "easy", status: "done" })[0].patterns[0].problems.map((row) => row.id)).toEqual([1]);
    expect(filterPatternSections(library.sections, { difficulty: "medium" })).toEqual([]);
  });
});

function problem(overrides: Partial<Problem> = {}): Problem {
  return {
    id: 1,
    sheetSourceId: 1,
    sheetRowIndex: 3,
    problemNumber: 1,
    topic: "Arrays & Hashing",
    question: "Two Sum",
    whyItMatters: null,
    pattern: "Hash Map",
    difficulty: "Easy",
    rawLink: "LC #1",
    leetcodeId: 1,
    leetcodeSlug: "two-sum",
    status: "Done",
    tries: 1,
    notes: null,
    updatedAt: new Date("2026-08-10T00:00:00Z"),
    ...overrides,
  };
}
