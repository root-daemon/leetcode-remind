import { describe, expect, test } from "bun:test";
import {
  dateForPace,
  daysInclusive,
  nextReview,
  paceForDeadline,
  shiftIsoDay,
} from "./scheduler";

describe("study scheduler", () => {
  test("counts target day inclusively", () => {
    expect(daysInclusive("2026-07-15", "2026-07-17")).toBe(3);
  });

  test("caps an aggressive deadline and reports a realistic date", () => {
    expect(paceForDeadline(20, "2026-07-15", "2026-07-17", 3)).toEqual({
      planned: 3,
      required: 7,
      realisticDate: "2026-07-21",
    });
  });

  test("links pace back to a completion date", () => {
    expect(dateForPace(10, "2026-07-15", 3)).toBe("2026-07-18");
    expect(shiftIsoDay("2026-07-31", 1)).toBe("2026-08-01");
  });

  test("uses the agreed recall intervals", () => {
    expect(nextReview("again", 14, 3)).toEqual({ intervalDays: 1, goodStage: 0 });
    expect(nextReview("hard", 7, 1)).toEqual({ intervalDays: 11, goodStage: 1 });
    expect(nextReview("good", 3, 0)).toEqual({ intervalDays: 7, goodStage: 1 });
    expect(nextReview("good", 60, 4)).toEqual({ intervalDays: 60, goodStage: 4 });
  });
});
