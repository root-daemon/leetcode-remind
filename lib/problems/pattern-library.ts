import type { Problem } from "@/db/schema";

export type PatternTier = "Foundation" | "Core techniques" | "Advanced";

export type PatternCategory = {
  id: string;
  title: string;
  tier: PatternTier;
  order: number;
};

export type PatternDefinition = {
  id: string;
  title: string;
  categoryId: string;
  order: number;
  aliases: string[];
  topicAliases: string[];
  cues: string[];
  intuition: string;
  template: string;
  time: string;
  space: string;
  pitfalls: string[];
};

export type PatternProblem = Pick<
  Problem,
  | "id"
  | "sheetRowIndex"
  | "problemNumber"
  | "topic"
  | "question"
  | "whyItMatters"
  | "pattern"
  | "difficulty"
  | "leetcodeId"
  | "leetcodeSlug"
  | "status"
  | "tries"
  | "notes"
>;

export type PatternGroup = {
  id: string;
  title: string;
  definition: PatternDefinition | null;
  problems: PatternProblem[];
  firstSeenAt: number;
  done: number;
  revisit: number;
};

export type PatternSection = {
  category: PatternCategory;
  patterns: PatternGroup[];
  total: number;
  done: number;
  revisit: number;
};

export type PatternLibraryData = {
  sections: PatternSection[];
  total: number;
  done: number;
  revisit: number;
  patternCount: number;
};

export type PatternFilters = {
  query?: string;
  difficulty?: string;
  status?: string;
};

export const PATTERN_CATEGORIES: PatternCategory[] = [
  { id: "arrays-hashing", title: "Arrays & Hashing", tier: "Foundation", order: 0 },
  { id: "two-pointers", title: "Two Pointers", tier: "Foundation", order: 1 },
  { id: "sliding-window", title: "Sliding Window", tier: "Foundation", order: 2 },
  { id: "stack", title: "Stack", tier: "Foundation", order: 3 },
  { id: "binary-search", title: "Binary Search", tier: "Foundation", order: 4 },
  { id: "linked-list", title: "Linked List", tier: "Foundation", order: 5 },
  { id: "trees", title: "Trees", tier: "Core techniques", order: 6 },
  { id: "heap", title: "Heap / Priority Queue", tier: "Core techniques", order: 7 },
  { id: "backtracking", title: "Backtracking", tier: "Core techniques", order: 8 },
  { id: "intervals", title: "Intervals", tier: "Core techniques", order: 9 },
  { id: "greedy", title: "Greedy", tier: "Core techniques", order: 10 },
  { id: "graphs", title: "Graphs", tier: "Core techniques", order: 11 },
  { id: "dynamic-programming", title: "Dynamic Programming", tier: "Core techniques", order: 12 },
  { id: "tries", title: "Tries", tier: "Advanced", order: 13 },
  { id: "advanced-graphs", title: "Advanced Graphs", tier: "Advanced", order: 14 },
  { id: "bit-manipulation", title: "Bit Manipulation", tier: "Advanced", order: 15 },
  { id: "math-geometry", title: "Math & Geometry", tier: "Advanced", order: 16 },
];

const OTHER_CATEGORY: PatternCategory = {
  id: "other-patterns",
  title: "Other patterns",
  tier: "Advanced",
  order: 999,
};

export const PATTERN_CATALOG: PatternDefinition[] = [
  {
    id: "hash-map-set",
    title: "Hash Map / Set",
    categoryId: "arrays-hashing",
    order: 0,
    aliases: ["hash map", "hashmap", "hash set", "hashing", "frequency map", "frequency count", "counting", "lookup table", "arrays and hashing"],
    topicAliases: ["array", "arrays", "arrays and hashing", "hashing"],
    cues: ["Need O(1) membership", "Count frequencies", "Remember a previously seen value"],
    intuition: "Trade extra memory for fast lookup. Store exactly the information the next step needs: presence, count, index, or the best value seen so far.",
    template: `def solve(nums):
    seen = {}
    for i, value in enumerate(nums):
        needed = target - value
        if needed in seen:
            return seen[needed], i
        seen[value] = i
    return None`,
    time: "O(n) average",
    space: "O(n)",
    pitfalls: ["Check whether duplicates matter", "Store before or after lookup deliberately", "Worst-case hashing is not strictly O(1)"],
  },
  {
    id: "prefix-sum",
    title: "Prefix Sum",
    categoryId: "arrays-hashing",
    order: 1,
    aliases: ["prefix sum", "prefix sums", "prefix suffix", "cumulative sum", "subarray sum", "running sum"],
    topicAliases: [],
    cues: ["Many range-sum queries", "Subarray sum equals k", "Compare everything before an index"],
    intuition: "Represent a range by the difference between two cumulative states. Combine prefix sums with a frequency map when the left boundary is unknown.",
    template: `def count_subarrays(nums, k):
    prefix = answer = 0
    freq = {0: 1}
    for value in nums:
        prefix += value
        answer += freq.get(prefix - k, 0)
        freq[prefix] = freq.get(prefix, 0) + 1
    return answer`,
    time: "O(n)",
    space: "O(n)",
    pitfalls: ["Seed prefix 0 before iterating", "Use counts, not only presence", "Do not use a sliding window when negatives break monotonicity"],
  },
  {
    id: "sorting",
    title: "Sorting & Custom Ordering",
    categoryId: "arrays-hashing",
    order: 2,
    aliases: ["sorting", "sort", "custom sort", "custom comparator", "ordering", "coordinate compression"],
    topicAliases: [],
    cues: ["Order reveals adjacent structure", "Need deterministic grouping", "A custom key makes the next scan simple"],
    intuition: "Pay O(n log n) once to expose an order that makes the remaining decisions local. Sort by the exact field your scanning invariant depends on.",
    template: `def ordered_scan(items):
    items.sort(key=lambda item: (item[0], -item[1]))
    answer = []
    for item in items:
        if useful(item, answer):
            answer.append(item)
    return answer`,
    time: "O(n log n)",
    space: "O(n) in Python's worst case",
    pitfalls: ["Do not destroy original indices when they are needed", "Define tie-breaking explicitly", "Python key functions are usually clearer than comparators"],
  },
  {
    id: "two-pointers",
    title: "Two Pointers",
    categoryId: "two-pointers",
    order: 0,
    aliases: ["two pointer", "two pointers", "left right pointer", "opposite pointers", "partition"],
    topicAliases: ["two pointers", "two pointer"],
    cues: ["Sorted input", "Compare opposite ends", "Need pairs or in-place compaction"],
    intuition: "Maintain two positions whose movement safely discards impossible choices. State why moving one pointer cannot remove a valid answer.",
    template: `def two_pointer(nums, target):
    left, right = 0, len(nums) - 1
    while left < right:
        total = nums[left] + nums[right]
        if total == target:
            return left, right
        if total < target:
            left += 1
        else:
            right -= 1
    return None`,
    time: "O(n) after sorting",
    space: "O(1)",
    pitfalls: ["Sorting may lose original indices", "Choose < versus <= carefully", "Prove which pointer is safe to move"],
  },
  {
    id: "fast-slow-pointers",
    title: "Fast & Slow Pointers",
    categoryId: "two-pointers",
    order: 1,
    aliases: ["fast slow", "slow fast", "floyd", "cycle detection", "tortoise hare", "middle of linked list"],
    topicAliases: [],
    cues: ["Detect a cycle", "Find a midpoint", "Pointers move at different rates"],
    intuition: "Different pointer speeds expose structure without extra memory. In a cycle, the distance between pointers changes modulo the cycle length.",
    template: `def has_cycle(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next
        fast = fast.next.next
        if slow is fast:
            return True
    return False`,
    time: "O(n)",
    space: "O(1)",
    pitfalls: ["Guard both fast and fast.next", "Identity matters for nodes, not value equality", "Cycle entry needs a second phase"],
  },
  {
    id: "sliding-window",
    title: "Sliding Window",
    categoryId: "sliding-window",
    order: 0,
    aliases: ["sliding window", "variable window", "fixed window", "window technique", "two pointer window"],
    topicAliases: ["sliding window"],
    cues: ["Contiguous subarray or substring", "Longest/shortest valid range", "Validity changes incrementally"],
    intuition: "Reuse work between adjacent ranges. Expand the right edge, then shrink the left edge until the invariant is restored.",
    template: `def longest_valid(items):
    left = answer = 0
    state = {}
    for right, value in enumerate(items):
        add(state, value)
        while not valid(state):
            remove(state, items[left])
            left += 1
        answer = max(answer, right - left + 1)
    return answer`,
    time: "O(n) when each edge moves once",
    space: "O(k) for window state",
    pitfalls: ["Decide whether to update before or after shrinking", "A sum window usually needs non-negative values", "Use while, not if, when multiple removals may be needed"],
  },
  {
    id: "stack",
    title: "Stack Simulation",
    categoryId: "stack",
    order: 0,
    aliases: ["stack", "parentheses", "expression evaluation", "simulation stack", "undo"],
    topicAliases: ["stack", "stacks"],
    cues: ["Nested structure", "Undo the most recent action", "Match opening and closing tokens"],
    intuition: "A stack preserves unresolved work in last-in, first-out order. Define precisely what every stored entry represents.",
    template: `def valid_parentheses(text):
    pairs = {")": "(", "]": "[", "}": "{"}
    stack = []
    for char in text:
        if char not in pairs:
            stack.append(char)
        elif not stack or stack.pop() != pairs[char]:
            return False
    return not stack`,
    time: "O(n)",
    space: "O(n)",
    pitfalls: ["Check emptiness before pop", "Store indices when distance matters", "Write down the stack invariant first"],
  },
  {
    id: "monotonic-stack",
    title: "Monotonic Stack",
    categoryId: "stack",
    order: 1,
    aliases: ["monotonic stack", "monotonic increasing stack", "monotonic decreasing stack", "next greater", "next smaller", "previous greater", "histogram"],
    topicAliases: [],
    cues: ["Next greater/smaller element", "Nearest boundary", "Each item waits for a future answer"],
    intuition: "Keep only candidates that a future value could still need. Popped entries receive their answer exactly once, giving linear time.",
    template: `def next_greater(nums):
    answer = [-1] * len(nums)
    stack = []  # unresolved indices, decreasing by value
    for i, value in enumerate(nums):
        while stack and nums[stack[-1]] < value:
            answer[stack.pop()] = value
        stack.append(i)
    return answer`,
    time: "O(n)",
    space: "O(n)",
    pitfalls: ["Choose strict versus non-strict comparison", "Indices are usually more useful than values", "Handle entries left in the stack"],
  },
  {
    id: "binary-search",
    title: "Binary Search",
    categoryId: "binary-search",
    order: 0,
    aliases: ["binary search", "lower bound", "upper bound", "search on answer", "answer space", "parametric search"],
    topicAliases: ["binary search"],
    cues: ["Sorted or monotonic space", "Find first/last valid value", "Can test a candidate answer"],
    intuition: "Binary search needs a monotonic predicate, not necessarily an array. Maintain a closed interval and make each branch discard at least one candidate.",
    template: `def first_true(low, high, feasible):
    answer = None
    while low <= high:
        mid = low + (high - low) // 2
        if feasible(mid):
            answer = mid
            high = mid - 1
        else:
            low = mid + 1
    return answer`,
    time: "O(log range) × predicate cost",
    space: "O(1)",
    pitfalls: ["Confirm the predicate is monotonic", "Keep interval conventions consistent", "Record a valid answer before moving toward the boundary"],
  },
  {
    id: "linked-list",
    title: "Linked List Rewiring",
    categoryId: "linked-list",
    order: 0,
    aliases: ["linked list", "reverse linked list", "pointer reversal", "dummy node", "list rewiring"],
    topicAliases: ["linked list", "linked lists"],
    cues: ["Insert/delete near a node", "Reverse a chain", "Merge pointer-based sequences"],
    intuition: "Save the next pointer before changing links. Dummy nodes remove special cases at the head and make the same invariant work everywhere.",
    template: `def reverse(head):
    previous, current = None, head
    while current:
        following = current.next
        current.next = previous
        previous = current
        current = following
    return previous`,
    time: "O(n)",
    space: "O(1)",
    pitfalls: ["Save next before overwriting it", "Return the new head", "Draw the local pointers before coding complex rewires"],
  },
  {
    id: "tree-dfs",
    title: "Tree DFS",
    categoryId: "trees",
    order: 0,
    aliases: ["tree dfs", "dfs", "bfs dfs", "depth first search tree", "tree recursion", "preorder", "inorder", "postorder", "recursive tree"],
    topicAliases: ["tree", "trees", "binary tree", "binary trees", "trees and bst"],
    cues: ["Answer comes from child subtrees", "Root-to-leaf path", "Need pre/in/post-order processing"],
    intuition: "Define what one recursive call returns for a subtree. Combine left and right results locally; use nonlocal state only when the answer is not naturally returned.",
    template: `def dfs(node):
    if not node:
        return BASE
    left = dfs(node.left)
    right = dfs(node.right)
    return combine(node, left, right)`,
    time: "O(n)",
    space: "O(h) recursion stack",
    pitfalls: ["State the base-case return value", "Separate returned state from global answer", "A skewed tree can make h = n"],
  },
  {
    id: "tree-bfs",
    title: "Tree BFS / Level Order",
    categoryId: "trees",
    order: 1,
    aliases: ["tree bfs", "bfs", "level order", "breadth first search tree", "level traversal", "zigzag traversal"],
    topicAliases: [],
    cues: ["Work level by level", "Nearest node by depth", "Need left-to-right nodes at each depth"],
    intuition: "The queue frontier contains exactly one breadth layer at a time. Snapshot its size before processing when level boundaries matter.",
    template: `from collections import deque

def levels(root):
    if not root:
        return []
    queue, answer = deque([root]), []
    while queue:
        level = []
        for _ in range(len(queue)):
            node = queue.popleft()
            level.append(node.val)
            if node.left: queue.append(node.left)
            if node.right: queue.append(node.right)
        answer.append(level)
    return answer`,
    time: "O(n)",
    space: "O(width)",
    pitfalls: ["Snapshot level size before adding children", "Handle an empty root", "Use deque instead of list.pop(0)"],
  },
  {
    id: "heap-top-k",
    title: "Heap / Top K",
    categoryId: "heap",
    order: 0,
    aliases: ["heap", "priority queue", "min heap", "max heap", "top k", "kth largest", "kth smallest"],
    topicAliases: ["heap", "priority queue", "heap priority queue"],
    cues: ["Repeatedly need the best remaining item", "Keep only top k", "Merge sorted streams"],
    intuition: "A heap maintains one extreme efficiently. For top-k problems, keep the opposite extreme at the root so unwanted candidates are easy to remove.",
    template: `import heapq

def top_k(nums, k):
    heap = []
    for value in nums:
        heapq.heappush(heap, value)
        if len(heap) > k:
            heapq.heappop(heap)
    return heap[0]`,
    time: "O(n log k)",
    space: "O(k)",
    pitfalls: ["Python heapq is a min-heap", "Store tie-breakers for non-comparable objects", "Do not sort the whole input when k is small"],
  },
  {
    id: "backtracking",
    title: "Backtracking",
    categoryId: "backtracking",
    order: 0,
    aliases: ["backtracking", "subsets", "permutations", "combinations", "n queens", "choose explore unchoose", "decision tree"],
    topicAliases: ["backtracking", "recursion and backtracking"],
    cues: ["Generate every valid choice", "Constraint satisfaction", "Explore a decision tree"],
    intuition: "Build one partial candidate, recursively explore legal next choices, then undo the choice. Prune as soon as a partial state cannot lead to an answer.",
    template: `def backtrack(start, path):
    if complete(path):
        answer.append(path.copy())
        return
    for i in range(start, len(items)):
        if invalid(items[i], path):
            continue
        path.append(items[i])
        backtrack(i + 1, path)
        path.pop()`,
    time: "Usually exponential; output-sensitive",
    space: "O(depth) excluding output",
    pitfalls: ["Copy mutable paths when saving", "Undo every mutation", "Sort first when duplicate skipping depends on adjacency"],
  },
  {
    id: "intervals",
    title: "Intervals",
    categoryId: "intervals",
    order: 0,
    aliases: ["interval", "intervals", "merge intervals", "meeting rooms", "sweep line", "overlap"],
    topicAliases: ["interval", "intervals"],
    cues: ["Ranges overlap", "Schedule conflicts", "Need active events over time"],
    intuition: "Sorting exposes local structure. After sorting by start, compare only against the last merged interval; use separate start/end events when active counts matter.",
    template: `def merge(intervals):
    intervals.sort()
    merged = []
    for start, end in intervals:
        if not merged or start > merged[-1][1]:
            merged.append([start, end])
        else:
            merged[-1][1] = max(merged[-1][1], end)
    return merged`,
    time: "O(n log n)",
    space: "O(n) output",
    pitfalls: ["Clarify whether touching intervals overlap", "Sort by the dimension your invariant expects", "For event sweeps, define tie ordering"],
  },
  {
    id: "greedy",
    title: "Greedy",
    categoryId: "greedy",
    order: 0,
    aliases: ["greedy", "local optimum", "activity selection", "kadane", "jump game"],
    topicAliases: ["greedy", "greedy algorithms"],
    cues: ["A local choice permanently simplifies the future", "Need maximum compatible items", "Track best prefix state"],
    intuition: "Choose the locally best state only when an exchange argument or invariant proves an optimal solution can make the same choice.",
    template: `def max_non_overlapping(intervals):
    intervals.sort(key=lambda item: item[1])
    count, last_end = 0, float("-inf")
    for start, end in intervals:
        if start >= last_end:
            count += 1
            last_end = end
    return count`,
    time: "Often O(n log n) with sorting",
    space: "O(1) beyond sorting",
    pitfalls: ["A plausible local rule is not a proof", "Test choices on small counterexamples", "Know whether equal boundaries are compatible"],
  },
  {
    id: "graph-traversal",
    title: "Graph BFS / DFS",
    categoryId: "graphs",
    order: 0,
    aliases: ["graph bfs", "graph dfs", "bfs", "dfs", "bfs dfs", "graph traversal", "flood fill", "connected components", "islands", "breadth first search", "depth first search"],
    topicAliases: ["graph", "graphs", "bfs dfs fundamentals"],
    cues: ["Connectivity or components", "Grid neighbors", "Reachability from a source"],
    intuition: "Model states as nodes and legal transitions as edges. Mark visited when scheduling a node so it cannot enter the frontier twice.",
    template: `from collections import deque

def bfs(start, graph):
    queue = deque([start])
    seen = {start}
    while queue:
        node = queue.popleft()
        for neighbor in graph[node]:
            if neighbor not in seen:
                seen.add(neighbor)
                queue.append(neighbor)
    return seen`,
    time: "O(V + E)",
    space: "O(V)",
    pitfalls: ["Mark visited when enqueuing", "For grids, validate bounds before access", "Disconnected graphs require starting from every unseen node"],
  },
  {
    id: "topological-sort",
    title: "Topological Sort",
    categoryId: "graphs",
    order: 1,
    aliases: ["topological sort", "topo sort", "kahn", "course schedule", "directed acyclic graph", "dag ordering"],
    topicAliases: ["topo sort and directed graphs"],
    cues: ["Prerequisites or dependencies", "Need a valid ordering", "Detect a directed cycle"],
    intuition: "Repeatedly remove nodes with no remaining prerequisites. If fewer than V nodes are removed, a directed cycle blocks the rest.",
    template: `from collections import deque

def topo_sort(graph, indegree):
    queue = deque(i for i, degree in enumerate(indegree) if degree == 0)
    order = []
    while queue:
        node = queue.popleft()
        order.append(node)
        for neighbor in graph[node]:
            indegree[neighbor] -= 1
            if indegree[neighbor] == 0:
                queue.append(neighbor)
    return order if len(order) == len(graph) else []`,
    time: "O(V + E)",
    space: "O(V + E)",
    pitfalls: ["Orient edges consistently", "Copy indegrees if the input must survive", "An ordering exists only for a DAG"],
  },
  {
    id: "union-find",
    title: "Union Find / DSU",
    categoryId: "advanced-graphs",
    order: 0,
    aliases: ["union find", "disjoint set", "dsu", "kruskal", "dynamic connectivity"],
    topicAliases: ["mst and disjoint set dsu"],
    cues: ["Repeated connectivity queries", "Merge components", "Detect cycle while adding undirected edges"],
    intuition: "Represent each component by a root. Path compression flattens searches; union by size/rank prevents tall trees.",
    template: `class DSU:
    def __init__(self, n):
        self.parent = list(range(n))
        self.size = [1] * n

    def find(self, x):
        if self.parent[x] != x:
            self.parent[x] = self.find(self.parent[x])
        return self.parent[x]

    def union(self, a, b):
        ra, rb = self.find(a), self.find(b)
        if ra == rb: return False
        if self.size[ra] < self.size[rb]: ra, rb = rb, ra
        self.parent[rb] = ra
        self.size[ra] += self.size[rb]
        return True`,
    time: "Amortized O(alpha(n)) per operation",
    space: "O(n)",
    pitfalls: ["Compare roots, not original nodes", "Update size/rank on the new root", "DSU does not recover actual paths"],
  },
  {
    id: "shortest-path",
    title: "Shortest Path",
    categoryId: "advanced-graphs",
    order: 1,
    aliases: ["shortest path", "dijkstra", "bellman ford", "floyd warshall", "weighted graph", "0 1 bfs"],
    topicAliases: ["shortest path algorithms", "advanced graph algorithms", "advanced graphs"],
    cues: ["Minimum path cost", "Weighted transitions", "Relax edges to improve distances"],
    intuition: "Choose the algorithm from edge weights. Dijkstra finalizes the cheapest frontier state only when weights are non-negative.",
    template: `import heapq

def dijkstra(start, graph):
    distance = {start: 0}
    heap = [(0, start)]
    while heap:
        dist, node = heapq.heappop(heap)
        if dist != distance[node]:
            continue
        for neighbor, weight in graph[node]:
            candidate = dist + weight
            if candidate < distance.get(neighbor, float("inf")):
                distance[neighbor] = candidate
                heapq.heappush(heap, (candidate, neighbor))
    return distance`,
    time: "O((V + E) log V) with a heap",
    space: "O(V + E)",
    pitfalls: ["Dijkstra requires non-negative weights", "Skip stale heap entries", "Unweighted shortest path needs only BFS"],
  },
  {
    id: "dynamic-programming",
    title: "Dynamic Programming",
    categoryId: "dynamic-programming",
    order: 0,
    aliases: ["dynamic programming", "dp", "memoization", "tabulation", "knapsack", "longest common subsequence", "lis", "state transition"],
    topicAliases: ["1d dp", "1 d dp", "1d dynamic programming", "2d dp", "2 d dp", "2d dynamic programming", "dynamic programming"],
    cues: ["Overlapping subproblems", "Optimize/count ways across choices", "Answer depends on a small state"],
    intuition: "Define a state that contains all information needed for the future and nothing more. Write the recurrence, base cases, and evaluation order before optimizing memory.",
    template: `from functools import cache

@cache
def dp(index, state):
    if index == len(items):
        return BASE
    skip = dp(index + 1, state)
    take = VALUE + dp(index + 1, next_state(state))
    return best(skip, take)`,
    time: "Number of states × transitions per state",
    space: "Number of states",
    pitfalls: ["The memo key must capture every changing dependency", "Use impossible sentinels carefully", "Do not optimize space before the recurrence is correct"],
  },
  {
    id: "trie",
    title: "Trie",
    categoryId: "tries",
    order: 0,
    aliases: ["trie", "prefix tree", "word dictionary", "autocomplete"],
    topicAliases: ["trie", "tries"],
    cues: ["Prefix lookup", "Many words share prefixes", "Wildcard word search"],
    intuition: "Store characters as edges so shared prefixes reuse work. Each node represents the prefix on the path from the root.",
    template: `class TrieNode:
    def __init__(self):
        self.children = {}
        self.is_word = False

def insert(root, word):
    node = root
    for char in word:
        node = node.children.setdefault(char, TrieNode())
    node.is_word = True`,
    time: "O(length) per insert/search",
    space: "O(total inserted characters)",
    pitfalls: ["Track complete words separately from prefixes", "Dictionary children are simpler than fixed arrays for broad alphabets", "Wildcard search may branch exponentially"],
  },
  {
    id: "bit-manipulation",
    title: "Bit Manipulation",
    categoryId: "bit-manipulation",
    order: 0,
    aliases: ["bit manipulation", "bitwise", "xor", "bit mask", "bitmask", "set bit", "power of two"],
    topicAliases: ["bit manipulation", "bits"],
    cues: ["Boolean state fits in bits", "Pairs cancel with XOR", "Enumerate subsets compactly"],
    intuition: "Treat an integer as a compact set of binary flags. XOR keeps bits with odd frequency and is reversible without extra memory.",
    template: `def bit_helpers(mask, i):
    is_set = (mask >> i) & 1
    with_bit = mask | (1 << i)
    without_bit = mask & ~(1 << i)
    toggled = mask ^ (1 << i)
    return is_set, with_bit, without_bit, toggled`,
    time: "Usually O(1) per operation",
    space: "O(1)",
    pitfalls: ["Parenthesize mixed bitwise expressions", "Python integers are unbounded", "Know whether signed representation affects the task"],
  },
  {
    id: "math-geometry",
    title: "Math & Geometry",
    categoryId: "math-geometry",
    order: 0,
    aliases: ["math", "geometry", "gcd", "sieve", "prime", "matrix", "coordinate", "modular arithmetic"],
    topicAliases: ["math", "geometry", "math and geometry", "maths"],
    cues: ["Number-theory property", "Coordinates or orientation", "Exploit arithmetic invariants"],
    intuition: "Translate the statement into an invariant or algebraic relation before simulating. Normalize signs and use integer arithmetic whenever exactness matters.",
    template: `from math import gcd

def normalized_direction(dx, dy):
    if dx == 0 and dy == 0:
        return 0, 0
    factor = gcd(abs(dx), abs(dy))
    dx, dy = dx // factor, dy // factor
    if dx < 0 or (dx == 0 and dy < 0):
        dx, dy = -dx, -dy
    return dx, dy`,
    time: "Depends on the chosen formula/algorithm",
    space: "Usually O(1) or O(n)",
    pitfalls: ["Avoid floating-point equality", "Normalize equivalent representations", "Apply modulo during arithmetic, not only at the end"],
  },
];

const categoryById = new Map(PATTERN_CATEGORIES.map((category) => [category.id, category]));

export function isCoveredStatus(status: string | null | undefined): boolean {
  const normalized = normalize(status ?? "");
  return normalized === "done" || normalized === "revisit";
}

export function classifyPattern(problem: Pick<Problem, "pattern" | "topic">): PatternDefinition | null {
  const rawPattern = problem.pattern?.trim();
  if (rawPattern) return bestMatch(rawPattern, "aliases", problem.topic ?? undefined);
  const rawTopic = problem.topic?.trim();
  return rawTopic ? bestMatch(rawTopic, "topicAliases") : null;
}

export function buildPatternLibrary(rows: Problem[]): PatternLibraryData {
  const covered = rows
    .filter((problem) => isCoveredStatus(problem.status))
    .sort((a, b) => a.sheetRowIndex - b.sheetRowIndex);
  const grouped = new Map<string, PatternGroup & { categoryId: string }>();

  for (const problem of covered) {
    const definition = classifyPattern(problem);
    const fallbackTitle = problem.pattern?.trim() || problem.topic?.trim() || "Uncategorized";
    const key = definition ? definition.id : `other:${normalize(fallbackTitle) || "uncategorized"}`;
    const current = grouped.get(key) ?? {
      id: key,
      title: definition?.title ?? fallbackTitle,
      definition,
      categoryId: definition?.categoryId ?? OTHER_CATEGORY.id,
      problems: [],
      firstSeenAt: problem.sheetRowIndex,
      done: 0,
      revisit: 0,
    };
    current.problems.push(toPatternProblem(problem));
    current.firstSeenAt = Math.min(current.firstSeenAt, problem.sheetRowIndex);
    if (normalize(problem.status) === "revisit") current.revisit += 1;
    else current.done += 1;
    grouped.set(key, current);
  }

  const sectionsByCategory = new Map<string, PatternSection>();
  for (const group of grouped.values()) {
    const category = categoryById.get(group.categoryId) ?? OTHER_CATEGORY;
    const section = sectionsByCategory.get(category.id) ?? {
      category,
      patterns: [],
      total: 0,
      done: 0,
      revisit: 0,
    };
    const { categoryId: _categoryId, ...publicGroup } = group;
    section.patterns.push(publicGroup);
    section.total += publicGroup.problems.length;
    section.done += publicGroup.done;
    section.revisit += publicGroup.revisit;
    sectionsByCategory.set(category.id, section);
  }

  const sections = [...sectionsByCategory.values()]
    .map((section) => ({
      ...section,
      patterns: section.patterns.sort(
        (a, b) =>
          (a.definition?.order ?? 999) - (b.definition?.order ?? 999) ||
          a.firstSeenAt - b.firstSeenAt ||
          a.title.localeCompare(b.title),
      ),
    }))
    .sort((a, b) => a.category.order - b.category.order);

  return {
    sections,
    total: covered.length,
    done: covered.filter((problem) => normalize(problem.status) === "done").length,
    revisit: covered.filter((problem) => normalize(problem.status) === "revisit").length,
    patternCount: [...grouped.values()].filter((group) => group.definition !== null).length,
  };
}

export function filterPatternSections(
  sections: PatternSection[],
  filters: PatternFilters,
): PatternSection[] {
  const query = normalize(filters.query ?? "");
  const difficulty = normalize(filters.difficulty ?? "");
  const status = normalize(filters.status ?? "");

  return sections.flatMap((section) => {
    const patterns = section.patterns.flatMap((group) => {
      const groupMatches = !query || searchableGroupText(section, group).includes(query);
      const problems = group.problems.filter((problem) => {
        if (difficulty && normalize(problem.difficulty ?? "") !== difficulty) return false;
        if (status && normalize(problem.status) !== status) return false;
        if (!query || groupMatches) return true;
        return searchableProblemText(problem).includes(query);
      });
      if (problems.length === 0) return [];
      return [{
        ...group,
        problems,
        done: problems.filter((problem) => normalize(problem.status) === "done").length,
        revisit: problems.filter((problem) => normalize(problem.status) === "revisit").length,
      }];
    });
    if (patterns.length === 0) return [];
    const problems = patterns.flatMap((pattern) => pattern.problems);
    return [{
      ...section,
      patterns,
      total: problems.length,
      done: problems.filter((problem) => normalize(problem.status) === "done").length,
      revisit: problems.filter((problem) => normalize(problem.status) === "revisit").length,
    }];
  });
}

function bestMatch(
  value: string,
  field: "aliases" | "topicAliases",
  topicContext?: string,
): PatternDefinition | null {
  const candidate = normalize(value);
  const normalizedTopic = normalize(topicContext ?? "");
  let best: { definition: PatternDefinition; score: number } | null = null;
  for (const definition of PATTERN_CATALOG) {
    for (const alias of definition[field]) {
      const normalizedAlias = normalize(alias);
      if (!normalizedAlias) continue;
      const exact = candidate === normalizedAlias;
      const contained = containsPhrase(candidate, normalizedAlias);
      if (!exact && !contained) continue;
      const category = categoryById.get(definition.categoryId);
      const contextMatches = normalizedTopic && [
        category?.title ?? "",
        ...definition.topicAliases,
      ].some((context) => {
        const normalizedContext = normalize(context);
        return normalizedContext && (
          normalizedTopic === normalizedContext ||
          containsPhrase(normalizedTopic, normalizedContext) ||
          containsPhrase(normalizedContext, normalizedTopic)
        );
      });
      const score = (exact ? 10_000 : 1_000) + normalizedAlias.length + (contextMatches ? 20_000 : 0);
      if (!best || score > best.score) best = { definition, score };
    }
  }
  return best?.definition ?? null;
}

function containsPhrase(value: string, phrase: string): boolean {
  return ` ${value} `.includes(` ${phrase} `);
}

function searchableGroupText(section: PatternSection, group: PatternGroup): string {
  const definition = group.definition;
  return normalize([
    section.category.title,
    group.title,
    ...(definition?.aliases ?? []),
    ...(definition?.cues ?? []),
  ].join(" "));
}

function searchableProblemText(problem: PatternProblem): string {
  return normalize([
    problem.question,
    problem.topic,
    problem.pattern,
    problem.notes,
    problem.whyItMatters,
  ].filter(Boolean).join(" "));
}

function normalize(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function toPatternProblem(problem: Problem): PatternProblem {
  return {
    id: problem.id,
    sheetRowIndex: problem.sheetRowIndex,
    problemNumber: problem.problemNumber,
    topic: problem.topic,
    question: problem.question,
    whyItMatters: problem.whyItMatters,
    pattern: problem.pattern,
    difficulty: problem.difficulty,
    leetcodeId: problem.leetcodeId,
    leetcodeSlug: problem.leetcodeSlug,
    status: problem.status,
    tries: problem.tries,
    notes: problem.notes,
  };
}
