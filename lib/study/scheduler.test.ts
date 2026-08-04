import { describe, expect, test } from "bun:test";
import {
  dateForPace,
  daysInclusive,
  isRevisableStatus,
  nextReview,
  paceForDeadline,
  planManualReviewSchedule,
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

  test("manual revise seeds a 3-day good schedule when none exists", () => {
    expect(planManualReviewSchedule("2026-08-04", "good", null)).toEqual({
      dueDate: "2026-08-07",
      intervalDays: 3,
      goodStage: 0,
    });
  });

  test("manual revise again schedules for tomorrow", () => {
    expect(planManualReviewSchedule("2026-08-04", "again", null)).toEqual({
      dueDate: "2026-08-05",
      intervalDays: 1,
      goodStage: 0,
    });
  });

  test("manual revise advances an existing good ladder", () => {
    expect(
      planManualReviewSchedule("2026-08-04", "good", {
        intervalDays: 3,
        goodStage: 0,
      }),
    ).toEqual({
      dueDate: "2026-08-11",
      intervalDays: 7,
      goodStage: 1,
    });
  });
});

describe("manual revise eligibility", () => {
  test("rejects Not Started and In Progress", () => {
    expect(isRevisableStatus("Not Started")).toBe(false);
    expect(isRevisableStatus("In Progress")).toBe(false);
    expect(isRevisableStatus("Done")).toBe(true);
    expect(isRevisableStatus("Revisit")).toBe(true);
  });
});
