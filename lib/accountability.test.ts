import { describe, expect, test } from "bun:test";
import {
  buildAccountabilityChartData,
  calculateAccountability,
} from "./accountability";

describe("calculateAccountability", () => {
  test("sets a 5 per day pace for 184 unfinished rows over 45 days", () => {
    const summary = calculateAccountability({
      total: 242,
      done: 58,
      today: "2026-06-30",
    });

    expect(summary.totalGoalDays).toBe(45);
    expect(summary.unfinished).toBe(184);
    expect(summary.requiredPerDay).toBe(5);
    expect(summary.expectedDoneByToday).toBe(58);
  });

  test("measures debt against the exact linear target pace", () => {
    const summary = calculateAccountability({
      total: 242,
      done: 58,
      today: "2026-07-03",
      days: [],
    });

    expect(summary.status).toBe("BEHIND");
    expect(summary.expectedDoneByToday).toBe(70);
    expect(summary.debt).toBe(12);
    expect(summary.todayRemaining).toBe(5);
  });

  test("adjusts required pace to the unfinished work and time left", () => {
    const summary = calculateAccountability({
      total: 242,
      done: 64,
      today: "2026-07-15",
      days: [{ date: "2026-07-15", done: 4 }],
    });

    expect(summary.daysLeft).toBe(30);
    expect(summary.unfinished).toBe(178);
    expect(summary.requiredPerDay).toBe(6);
    expect(summary.expectedDoneByToday).toBe(119);
    expect(summary.debt).toBe(55);
    expect(summary.todayRemaining).toBe(2);
  });

  test("only done count reduces unfinished work", () => {
    const summary = calculateAccountability({
      total: 242,
      done: 58,
      today: "2026-06-30",
      days: [{ date: "2026-06-30", done: 0 }],
    });

    expect(summary.unfinished).toBe(184);
    expect(summary.todayDone).toBe(0);
    expect(summary.todayRemaining).toBe(5);
    expect(summary.status).toBe("BEHIND");
  });

  test("target date with zero remaining is on track", () => {
    const summary = calculateAccountability({
      total: 242,
      done: 242,
      today: "2026-08-14",
      days: [{ date: "2026-08-14", done: 5 }],
    });

    expect(summary.daysLeft).toBe(0);
    expect(summary.unfinished).toBe(0);
    expect(summary.status).toBe("ON TRACK");
  });

  test("overdue unfinished goal is marked deadline missed", () => {
    const summary = calculateAccountability({
      total: 242,
      done: 200,
      today: "2026-08-15",
    });

    expect(summary.daysLeft).toBe(0);
    expect(summary.status).toBe("DEADLINE MISSED");
  });

  test("custom target date stretches pace and reduces required per day", () => {
    const summary = calculateAccountability({
      total: 242,
      done: 100,
      today: "2026-08-04",
      targetDate: "2026-12-31",
    });

    expect(summary.targetDate).toBe("2026-12-31");
    expect(summary.daysLeft).toBe(149);
    expect(summary.unfinished).toBe(142);
    expect(summary.requiredPerDay).toBe(1);
    expect(summary.status).not.toBe("DEADLINE MISSED");
  });
});

describe("buildAccountabilityChartData", () => {
  test("plots actual progress, the target, and a recovery path", () => {
    const summary = calculateAccountability({
      total: 242,
      done: 64,
      today: "2026-07-15",
    });

    const points = buildAccountabilityChartData(summary, [
      { date: "2026-06-30", solved: 58 },
      { date: "2026-07-14", solved: 60 },
      { date: "2026-07-15", solved: 64 },
    ]);

    expect(points).toHaveLength(46);
    expect(points[0]).toEqual({
      date: "2026-06-30",
      actual: 58,
      target: 58,
      recovery: null,
    });
    expect(points[15]).toEqual({
      date: "2026-07-15",
      actual: 64,
      target: 119,
      recovery: 64,
    });
    expect(points.at(-1)).toEqual({
      date: "2026-08-14",
      actual: null,
      target: 242,
      recovery: 242,
    });
  });
});
