import { describe, expect, test } from "bun:test";
import { scheduleReview } from "./sm2";

const now = new Date("2026-06-30T00:00:00Z");

describe("scheduleReview", () => {
  test("again schedules tomorrow and records a lapse", () => {
    const next = scheduleReview(
      { dueDate: now, intervalDays: 7, ease: 250, repetitions: 3, lapses: 0 },
      "again",
      now,
    );

    expect(next.intervalDays).toBe(1);
    expect(next.repetitions).toBe(0);
    expect(next.lapses).toBe(1);
    expect(next.dueDate.toISOString().slice(0, 10)).toBe("2026-07-01");
  });

  test("good and easy increase interval differently", () => {
    const good = scheduleReview(
      { dueDate: now, intervalDays: 7, ease: 250, repetitions: 2, lapses: 0 },
      "good",
      now,
    );
    const easy = scheduleReview(
      { dueDate: now, intervalDays: 7, ease: 250, repetitions: 2, lapses: 0 },
      "easy",
      now,
    );

    expect(good.intervalDays).toBe(18);
    expect(easy.intervalDays).toBe(19);
    expect(easy.ease).toBeGreaterThan(good.ease);
  });
});
