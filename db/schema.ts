import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

// -----------------------------------------------------------------------------
// users — single-user app, but keyed for future flexibility
// -----------------------------------------------------------------------------
export const users = pgTable("users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: text("name"),
  email: text("email").notNull().unique(),
  emailVerified: timestamp("email_verified", { withTimezone: true }),
  image: text("image"),
  timezone: text("timezone").default("Asia/Kolkata").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`now()`)
    .notNull(),
});

// -----------------------------------------------------------------------------
// Auth.js adapter tables (needed by @auth/drizzle-adapter)
// -----------------------------------------------------------------------------
export const accounts = pgTable(
  "accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { withTimezone: true }).notNull(),
});

export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

// -----------------------------------------------------------------------------
// sheet_sources — every sheet ever pointed at by the user. Exactly one active.
// -----------------------------------------------------------------------------
export const sheetSources = pgTable(
  "sheet_sources",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sheetId: text("sheet_id").notNull(),
    sheetTitle: text("sheet_title"),
    trackerTabName: text("tracker_tab_name").notNull(),
    label: text("label"),
    isActive: boolean("is_active").default(false).notNull(),
    addedAt: timestamp("added_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    lastValidatedAt: timestamp("last_validated_at", { withTimezone: true }),
  },
  (t) => [index("sheet_sources_user_active").on(t.userId, t.isActive)],
);

// -----------------------------------------------------------------------------
// problems — synced from the tracker sheet
// -----------------------------------------------------------------------------
export const problems = pgTable(
  "problems",
  {
    id: serial("id").primaryKey(),
    sheetSourceId: integer("sheet_source_id")
      .notNull()
      .references(() => sheetSources.id, { onDelete: "cascade" }),
    sheetRowIndex: integer("sheet_row_index").notNull(),
    problemNumber: integer("problem_number"),
    topic: text("topic"),
    question: text("question").notNull(),
    whyItMatters: text("why_it_matters"),
    pattern: text("pattern"),
    difficulty: text("difficulty"),
    rawLink: text("raw_link"),
    leetcodeId: integer("leetcode_id"),
    leetcodeSlug: text("leetcode_slug"),
    status: text("status").default("Not Started").notNull(),
    tries: integer("tries").default(0).notNull(),
    notes: text("notes"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (t) => [
    uniqueIndex("problems_source_row").on(t.sheetSourceId, t.sheetRowIndex),
    index("problems_topic").on(t.sheetSourceId, t.topic),
    index("problems_status").on(t.sheetSourceId, t.status),
  ],
);

// -----------------------------------------------------------------------------
// topics — denormalized topic cache, recomputed on each sync
// -----------------------------------------------------------------------------
export const topics = pgTable(
  "topics",
  {
    id: serial("id").primaryKey(),
    sheetSourceId: integer("sheet_source_id")
      .notNull()
      .references(() => sheetSources.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    ordering: integer("ordering").default(0).notNull(),
  },
  (t) => [uniqueIndex("topics_source_name").on(t.sheetSourceId, t.name)],
);

// -----------------------------------------------------------------------------
// notification_settings
// -----------------------------------------------------------------------------
export const notificationSettings = pgTable("notification_settings", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  enabled: boolean("enabled").default(false).notNull(),
  pushEnabled: boolean("push_enabled").default(false).notNull(),
  sendTimes: jsonb("send_times")
    .$type<string[]>()
    .default(["08:00"])
    .notNull(),
  timezone: text("timezone").default("Asia/Kolkata").notNull(),
  includeBlocks: jsonb("include_blocks")
    .$type<{
      overall: boolean;
      perTopic: boolean;
      revisit: boolean;
      nextUp: boolean;
      streak: boolean;
    }>()
    .default({
      overall: true,
      perTopic: true,
      revisit: true,
      nextUp: true,
      streak: true,
    })
    .notNull(),
  qstashScheduleIds: jsonb("qstash_schedule_ids")
    .$type<string[]>()
    .default([])
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .default(sql`now()`)
    .notNull(),
});

// -----------------------------------------------------------------------------
// push_subscriptions — one row per browser/PWA Web Push subscription
// -----------------------------------------------------------------------------
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (t) => [
    uniqueIndex("push_subscriptions_endpoint").on(t.endpoint),
    index("push_subscriptions_user").on(t.userId),
  ],
);

// -----------------------------------------------------------------------------
// notification_log
// -----------------------------------------------------------------------------
export const notificationLog = pgTable(
  "notification_log",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    sentAt: timestamp("sent_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    recipient: text("recipient").notNull(),
    subject: text("subject").notNull(),
    htmlSnapshot: text("html_snapshot").notNull(),
    error: text("error"),
  },
  (t) => [index("notif_log_user_sent").on(t.userId, t.sentAt)],
);

// -----------------------------------------------------------------------------
// leetcode_index — global number → slug cache
// -----------------------------------------------------------------------------
export const leetcodeIndex = pgTable(
  "leetcode_index",
  {
    number: integer("number").primaryKey(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    refreshedAt: timestamp("refreshed_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (t) => [index("leetcode_slug").on(t.slug)],
);

// -----------------------------------------------------------------------------
// sync_state — per active sheet
// -----------------------------------------------------------------------------
export const syncState = pgTable("sync_state", {
  sheetSourceId: integer("sheet_source_id")
    .primaryKey()
    .references(() => sheetSources.id, { onDelete: "cascade" }),
  lastSheetPullAt: timestamp("last_sheet_pull_at", { withTimezone: true }),
  lastSheetPullHash: text("last_sheet_pull_hash"),
  lastError: text("last_error"),
  rowCount: integer("row_count").default(0).notNull(),
});

// -----------------------------------------------------------------------------
// activity_log — used to compute streak (one row per status change)
// -----------------------------------------------------------------------------
export const activityLog = pgTable(
  "activity_log",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    problemId: integer("problem_id").references(() => problems.id, {
      onDelete: "set null",
    }),
    fromStatus: text("from_status"),
    toStatus: text("to_status"),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (t) => [index("activity_user_time").on(t.userId, t.occurredAt)],
);

// -----------------------------------------------------------------------------
// canonical_lists / canonical_problems — bundled interview list snapshots
// -----------------------------------------------------------------------------
export const canonicalLists = pgTable("canonical_lists", {
  key: text("key").primaryKey(),
  name: text("name").notNull(),
  sourceUrl: text("source_url").notNull(),
  version: text("version").notNull(),
});

export const canonicalProblems = pgTable(
  "canonical_problems",
  {
    listKey: text("list_key")
      .notNull()
      .references(() => canonicalLists.key, { onDelete: "cascade" }),
    ordering: integer("ordering").notNull(),
    leetcodeId: integer("leetcode_id"),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    topic: text("topic").notNull(),
    difficulty: text("difficulty"),
  },
  (t) => [
    primaryKey({ columns: [t.listKey, t.ordering] }),
    index("canonical_problem_slug").on(t.slug),
    index("canonical_problem_lc_id").on(t.leetcodeId),
  ],
);

// -----------------------------------------------------------------------------
// review_items / review_events — spaced repetition queue
// -----------------------------------------------------------------------------
export const reviewItems = pgTable(
  "review_items",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    problemId: integer("problem_id").references(() => problems.id, {
      onDelete: "cascade",
    }),
    itemType: text("item_type").default("problem").notNull(),
    topic: text("topic"),
    title: text("title").notNull(),
    dueDate: timestamp("due_date", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    intervalDays: integer("interval_days").default(0).notNull(),
    ease: integer("ease").default(250).notNull(),
    repetitions: integer("repetitions").default(0).notNull(),
    lapses: integer("lapses").default(0).notNull(),
    suspended: boolean("suspended").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (t) => [
    index("review_items_user_due").on(t.userId, t.dueDate),
    uniqueIndex("review_items_user_problem").on(t.userId, t.problemId),
    uniqueIndex("review_items_user_concept").on(
      t.userId,
      t.itemType,
      t.topic,
      t.title,
    ),
  ],
);

export const reviewEvents = pgTable(
  "review_events",
  {
    id: serial("id").primaryKey(),
    reviewItemId: integer("review_item_id")
      .notNull()
      .references(() => reviewItems.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    rating: text("rating").notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
    previousDueDate: timestamp("previous_due_date", { withTimezone: true }),
    nextDueDate: timestamp("next_due_date", { withTimezone: true }).notNull(),
    previousIntervalDays: integer("previous_interval_days")
      .default(0)
      .notNull(),
    nextIntervalDays: integer("next_interval_days").default(0).notNull(),
  },
  (t) => [
    index("review_events_user_time").on(t.userId, t.reviewedAt),
    index("review_events_item_time").on(t.reviewItemId, t.reviewedAt),
  ],
);

// -----------------------------------------------------------------------------
// study goals + stable daily assignments
// -----------------------------------------------------------------------------
export const studyGoals = pgTable("study_goals", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  targetDate: date("target_date").notNull(),
  dailyNewTarget: integer("daily_new_target").default(1).notNull(),
  maxDailyNew: integer("max_daily_new").default(3).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .default(sql`now()`)
    .notNull(),
});

export const dailyAssignments = pgTable(
  "daily_assignments",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    assignmentDate: date("assignment_date").notNull(),
    plannedNew: integer("planned_new").default(0).notNull(),
    rerollUsed: boolean("reroll_used").default(false).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (t) => [
    uniqueIndex("daily_assignments_user_date").on(t.userId, t.assignmentDate),
  ],
);

export const assignmentItems = pgTable(
  "assignment_items",
  {
    id: serial("id").primaryKey(),
    assignmentId: integer("assignment_id")
      .notNull()
      .references(() => dailyAssignments.id, { onDelete: "cascade" }),
    problemId: integer("problem_id")
      .notNull()
      .references(() => problems.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // new | review | bonus
    required: boolean("required").default(true).notNull(),
    state: text("state").default("assigned").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    recallRating: text("recall_rating"),
    rerollReason: text("reroll_reason"),
  },
  (t) => [
    uniqueIndex("assignment_items_assignment_problem").on(
      t.assignmentId,
      t.problemId,
    ),
    index("assignment_items_assignment").on(t.assignmentId),
  ],
);

export const reviewSchedules = pgTable(
  "review_schedules",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    problemId: integer("problem_id")
      .notNull()
      .references(() => problems.id, { onDelete: "cascade" }),
    dueDate: date("due_date").notNull(),
    intervalDays: integer("interval_days").default(3).notNull(),
    goodStage: integer("good_stage").default(0).notNull(),
    lastReviewedAt: timestamp("last_reviewed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.problemId] }),
    index("review_schedules_user_due").on(t.userId, t.dueDate),
  ],
);

// -----------------------------------------------------------------------------
// companion progression and idempotent rewards
// -----------------------------------------------------------------------------
export const companionProfiles = pgTable("companion_profiles", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  name: text("name").default("Byte").notNull(),
  coat: text("coat").default("cream").notNull(),
  bondPoints: integer("bond_points").default(0).notNull(),
  treats: integer("treats").default(0).notNull(),
  mood: text("mood").default("happy").notNull(),
  bestStreak: integer("best_streak").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .default(sql`now()`)
    .notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .default(sql`now()`)
    .notNull(),
});

export const rewardEvents = pgTable(
  "reward_events",
  {
    id: serial("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    eventKey: text("event_key").notNull(),
    eventType: text("event_type").notNull(),
    problemId: integer("problem_id").references(() => problems.id, {
      onDelete: "set null",
    }),
    bondDelta: integer("bond_delta").default(0).notNull(),
    treatDelta: integer("treat_delta").default(0).notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}),
    occurredAt: timestamp("occurred_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (t) => [
    uniqueIndex("reward_events_key").on(t.eventKey),
    index("reward_events_user_time").on(t.userId, t.occurredAt),
  ],
);

export const companionInventory = pgTable(
  "companion_inventory",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemKey: text("item_key").notNull(),
    equipped: boolean("equipped").default(false).notNull(),
    acquiredAt: timestamp("acquired_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.itemKey] })],
);

export const achievementUnlocks = pgTable(
  "achievement_unlocks",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    achievementKey: text("achievement_key").notNull(),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true })
      .default(sql`now()`)
      .notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.achievementKey] })],
);

export type SheetSource = typeof sheetSources.$inferSelect;
export type Problem = typeof problems.$inferSelect;
export type NewProblem = typeof problems.$inferInsert;
export type Topic = typeof topics.$inferSelect;
export type NotificationSettings = typeof notificationSettings.$inferSelect;
export type PushSubscriptionRow = typeof pushSubscriptions.$inferSelect;
export type NewPushSubscription = typeof pushSubscriptions.$inferInsert;
export type CanonicalList = typeof canonicalLists.$inferSelect;
export type CanonicalProblem = typeof canonicalProblems.$inferSelect;
export type ReviewItem = typeof reviewItems.$inferSelect;
export type ReviewEvent = typeof reviewEvents.$inferSelect;
export type StudyGoal = typeof studyGoals.$inferSelect;
export type DailyAssignment = typeof dailyAssignments.$inferSelect;
export type AssignmentItem = typeof assignmentItems.$inferSelect;
export type CompanionProfile = typeof companionProfiles.$inferSelect;
