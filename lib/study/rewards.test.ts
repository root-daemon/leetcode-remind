import { describe, expect, test } from "bun:test";
import {
  dailyCompleteEventKey,
  moodMissEventKey,
  problemCompleteEventKey,
  reviewCompleteEventKey,
  treatDeltaForDifficulty,
} from "./rewards";

describe("companion reward helpers", () => {
  test("maps difficulty to treat deltas", () => {
    expect(treatDeltaForDifficulty("Easy")).toBe(1);
    expect(treatDeltaForDifficulty("medium")).toBe(2);
    expect(treatDeltaForDifficulty("HARD")).toBe(3);
    expect(treatDeltaForDifficulty(null)).toBe(1);
  });

  test("uses stable idempotent event keys", () => {
    expect(problemCompleteEventKey("u1", 42)).toBe("problem-complete:u1:42");
    expect(reviewCompleteEventKey("u1", 42, "2026-07-23")).toBe(
      "review-complete:u1:42:2026-07-23",
    );
    expect(dailyCompleteEventKey("u1", "2026-07-23")).toBe(
      "daily-complete:u1:2026-07-23",
    );
    expect(moodMissEventKey("u1", "2026-07-22")).toBe("mood-miss:u1:2026-07-22");
  });
});

describe("companion consistency expectations", () => {
  test("prior covered problems should all be creditable exactly once", () => {
    const coveredIds = [1, 2, 3, 3, 4];
    const unique = [...new Set(coveredIds)];
    const already = new Set([2]);
    const pending = unique.filter((id) => !already.has(id));
    expect(pending).toEqual([1, 3, 4]);
  });
});
