export const GOOD_INTERVALS = [3, 7, 14, 30, 60] as const;

export function shiftIsoDay(iso: string, days: number): string {
  const date = new Date(`${iso}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
export function daysInclusive(from: string, to: string): number {
  const start = Date.parse(`${from}T00:00:00Z`);
  const end = Date.parse(`${to}T00:00:00Z`);
  return Math.max(1, Math.floor((end - start) / 86_400_000) + 1);
}

export function todayInTimezone(timezone: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

export function paceForDeadline(
  remaining: number,
  today: string,
  targetDate: string,
  cap: number,
): { planned: number; required: number; realisticDate: string } {
  if (remaining <= 0) return { planned: 0, required: 0, realisticDate: today };
  const required = Math.ceil(remaining / daysInclusive(today, targetDate));
  const planned = Math.min(Math.max(1, required), cap);
  return {
    planned,
    required,
    realisticDate: shiftIsoDay(today, Math.ceil(remaining / cap) - 1),
  };
}

export function dateForPace(
  remaining: number,
  today: string,
  pace: number,
): string {
  if (remaining <= 0) return today;
  return shiftIsoDay(today, Math.ceil(remaining / Math.max(1, pace)) - 1);
}

export function nextReview(
  rating: "again" | "hard" | "good",
  previousInterval: number,
  previousGoodStage: number,
): { intervalDays: number; goodStage: number } {
  if (rating === "again") return { intervalDays: 1, goodStage: 0 };
  if (rating === "hard") {
    return {
      intervalDays: Math.max(2, Math.round(previousInterval * 1.5)),
      goodStage: previousGoodStage,
    };
  }
  const stage = Math.min(previousGoodStage + 1, GOOD_INTERVALS.length - 1);
  return { intervalDays: GOOD_INTERVALS[stage], goodStage: stage };
}

export function isRevisableStatus(status: string) {
  const value = status.toLowerCase();
  return value === "done" || value === "revisit";
}

/** Plan the next reviewSchedules row for a manual Problems-page revise. */
export function planManualReviewSchedule(
  today: string,
  rating: "again" | "hard" | "good",
  previous?: { intervalDays: number; goodStage: number } | null,
): { dueDate: string; intervalDays: number; goodStage: number } {
  if (!previous) {
    // First schedule: match "new problem solved" seeding for good; otherwise rate from that seed.
    if (rating === "good") {
      return { dueDate: shiftIsoDay(today, 3), intervalDays: 3, goodStage: 0 };
    }
    const seeded = nextReview(rating, 3, 0);
    return {
      dueDate: shiftIsoDay(today, seeded.intervalDays),
      intervalDays: seeded.intervalDays,
      goodStage: seeded.goodStage,
    };
  }
  const next = nextReview(rating, previous.intervalDays, previous.goodStage);
  return {
    dueDate: shiftIsoDay(today, next.intervalDays),
    intervalDays: next.intervalDays,
    goodStage: next.goodStage,
  };
}

export function normalizeTopic(topic: string | null): string {
  return (topic ?? "uncategorized")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const TOPIC_ORDER = [
  ["arrays and hashing", "array", "hashing", "arrays"],
  ["two pointers", "two pointer"],
  ["stack", "stacks"],
  ["binary search"],
  ["sliding window"],
  ["linked list", "linked lists"],
  ["trees", "tree", "binary tree"],
  ["tries", "trie"],
  ["heap priority queue", "heap", "priority queue"],
  ["backtracking"],
  ["intervals", "interval"],
  ["greedy"],
  ["graphs", "graph"],
  ["1 d dp", "dynamic programming", "1d dynamic programming"],
  ["advanced graphs", "advanced graph"],
  ["2 d dp", "2d dynamic programming"],
  ["bit manipulation", "bits"],
  ["math and geometry", "math", "geometry"],
] as const;

export function canonicalTopicRank(topic: string | null): number {
  const normalized = normalizeTopic(topic);
  const index = TOPIC_ORDER.findIndex((aliases) =>
    aliases.some((alias) => normalized === alias || normalized.includes(alias)),
  );
  return index === -1 ? 10_000 : index;
}
