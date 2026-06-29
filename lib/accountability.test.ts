import { describe, expect, test } from "bun:test";
import { calculateAccountability } from "./accountability";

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

  test("missed days create behind status and debt", () => {
    const summary = calculateAccountability({
      total: 242,
      done: 58,
      today: "2026-07-03",
      days: [],
    });

    expect(summary.status).toBe("BEHIND");
    expect(summary.expectedDoneByToday).toBe(73);
    expect(summary.debt).toBe(15);
    expect(summary.todayRemaining).toBe(5);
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
});
