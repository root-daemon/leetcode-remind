export const TRAIL_TOPIC_LABELS = [
  "Arrays & Hashing",
  "Two Pointers",
  "Stack",
  "Binary Search",
  "Sliding Window",
  "Linked List",
  "Trees",
  "Tries",
  "Heap / Priority Queue",
  "Backtracking",
  "Intervals",
  "Greedy",
  "Graphs",
  "1-D DP",
  "Advanced Graphs",
  "2-D DP",
  "Bit Manipulation",
  "Math & Geometry",
] as const;

function normalized(value: string) {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const TRAIL_TOPIC_ALIASES: Record<string, string[]> = {
  "arrays and hashing": ["array", "arrays", "hashing"],
  trees: ["tree", "trees", "binary tree", "binary trees", "trees and bst"],
  graphs: [
    "graph",
    "graphs",
    "bfs dfs fundamentals",
    "topo sort and directed graphs",
    "shortest path algorithms",
    "mst and disjoint set dsu",
  ],
  "advanced graphs": ["advanced graph algorithms", "advanced graphs"],
  "heap priority queue": ["heap", "priority queue"],
  "1 d dp": ["1d dp", "1 d dp", "1d dynamic programming"],
  "2 d dp": ["2d dp", "2 d dp", "2d dynamic programming"],
};

export function matchesTrailTopic(topic: string, label: string) {
  const topicName = normalized(topic);
  const labelName = normalized(label);
  return (
    topicName === labelName ||
    (TRAIL_TOPIC_ALIASES[labelName] ?? []).some(
      (alias) => topicName === normalized(alias),
    )
  );
}

export function topicSlug(value: string) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function trailTopicFromSlug(slug: string) {
  return TRAIL_TOPIC_LABELS.find((label) => topicSlug(label) === slug) ?? null;
}
