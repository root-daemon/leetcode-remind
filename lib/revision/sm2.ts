export type RecallRating = "again" | "hard" | "good" | "easy";

export type ReviewState = {
  dueDate: Date;
  intervalDays: number;
  ease: number; // 250 = 2.5
  repetitions: number;
  lapses: number;
};

export type NextReviewState = ReviewState & {
  previousDueDate: Date;
  previousIntervalDays: number;
};

const MIN_EASE = 130;
const DEFAULT_EASE = 250;

export function scheduleReview(
  state: ReviewState,
  rating: RecallRating,
  reviewedAt = new Date(),
): NextReviewState {
  const previousDueDate = state.dueDate;
  const previousIntervalDays = state.intervalDays;
  let ease = state.ease || DEFAULT_EASE;
  let intervalDays = state.intervalDays;
  let repetitions = state.repetitions;
  let lapses = state.lapses;

  if (rating === "again") {
    ease = Math.max(MIN_EASE, ease - 20);
    intervalDays = 1;
    repetitions = 0;
    lapses += 1;
  } else if (rating === "hard") {
    ease = Math.max(MIN_EASE, ease - 10);
    intervalDays = Math.max(2, Math.ceil(Math.max(1, intervalDays) * 1.2));
    repetitions += 1;
  } else if (rating === "good") {
    if (repetitions === 0) intervalDays = 3;
    else if (repetitions === 1) intervalDays = 7;
    else intervalDays = Math.ceil(Math.max(1, intervalDays) * (ease / 100));
    repetitions += 1;
  } else {
    ease += 15;
    if (repetitions === 0) intervalDays = 5;
    else if (repetitions === 1) intervalDays = 12;
    else intervalDays = Math.ceil(Math.max(1, intervalDays) * (ease / 100));
    repetitions += 1;
  }

  return {
    previousDueDate,
    previousIntervalDays,
    dueDate: addDays(reviewedAt, intervalDays),
    intervalDays,
    ease,
    repetitions,
    lapses,
  };
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setUTCDate(next.getUTCDate() + days);
  return next;
}
