export const COMPANION_CATALOG = [
  { key: "collar-mint", name: "Mint collar", category: "collar", price: 20 },
  { key: "collar-sun", name: "Sun collar", category: "collar", price: 35 },
  { key: "toy-ball", name: "Tennis ball", category: "toy", price: 25 },
  { key: "toy-rope", name: "Rope toy", category: "toy", price: 40 },
  { key: "bed-cloud", name: "Cloud bed", category: "room", price: 55 },
  { key: "plant-fern", name: "Room fern", category: "room", price: 45 },
] as const;

export const STREAK_REWARDS = [
  { days: 3, key: "trick-spin", label: "Spin trick" },
  { days: 7, key: "scarf-ember", label: "Ember scarf" },
  { days: 14, key: "trick-high-five", label: "High-five trick" },
  { days: 30, key: "bed-starlight", label: "Starlight bed" },
  { days: 60, key: "trick-fetch", label: "Fetch trick" },
  { days: 100, key: "collar-legend", label: "Legend collar" },
] as const;

export const ACHIEVEMENTS = [
  { key: "first-solve", label: "First Step", detail: "Complete your first problem" },
  { key: "first-hard", label: "Hard Won", detail: "Complete a Hard problem" },
  { key: "first-review", label: "Second Pass", detail: "Complete your first review" },
  { key: "comeback", label: "Good to See You", detail: "Recover the companion's mood" },
  { key: "covered-30", label: "Trailblazer", detail: "Cover 30 problems" },
  { key: "covered-100", label: "Centurion", detail: "Cover 100 problems" },
  { key: "topic-master", label: "Trail Master", detail: "Cover an entire topic" },
  { key: "reviews-clear", label: "Clear Mind", detail: "Clear every due review" },
] as const;

export type Coat = "cream" | "black-tan" | "charcoal";
