CREATE TABLE "achievement_unlocks" (
	"user_id" text NOT NULL,
	"achievement_key" text NOT NULL,
	"unlocked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "achievement_unlocks_user_id_achievement_key_pk" PRIMARY KEY("user_id","achievement_key")
);
--> statement-breakpoint
CREATE TABLE "assignment_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"assignment_id" integer NOT NULL,
	"problem_id" integer NOT NULL,
	"kind" text NOT NULL,
	"required" boolean DEFAULT true NOT NULL,
	"state" text DEFAULT 'assigned' NOT NULL,
	"completed_at" timestamp with time zone,
	"recall_rating" text,
	"reroll_reason" text
);
--> statement-breakpoint
CREATE TABLE "companion_inventory" (
	"user_id" text NOT NULL,
	"item_key" text NOT NULL,
	"equipped" boolean DEFAULT false NOT NULL,
	"acquired_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "companion_inventory_user_id_item_key_pk" PRIMARY KEY("user_id","item_key")
);
--> statement-breakpoint
CREATE TABLE "companion_profiles" (
	"user_id" text PRIMARY KEY NOT NULL,
	"name" text DEFAULT 'Byte' NOT NULL,
	"coat" text DEFAULT 'cream' NOT NULL,
	"bond_points" integer DEFAULT 0 NOT NULL,
	"treats" integer DEFAULT 0 NOT NULL,
	"mood" text DEFAULT 'happy' NOT NULL,
	"best_streak" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "daily_assignments" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"assignment_date" date NOT NULL,
	"planned_new" integer DEFAULT 0 NOT NULL,
	"reroll_used" boolean DEFAULT false NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_schedules" (
	"user_id" text NOT NULL,
	"problem_id" integer NOT NULL,
	"due_date" date NOT NULL,
	"interval_days" integer DEFAULT 3 NOT NULL,
	"good_stage" integer DEFAULT 0 NOT NULL,
	"last_reviewed_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "review_schedules_user_id_problem_id_pk" PRIMARY KEY("user_id","problem_id")
);
--> statement-breakpoint
CREATE TABLE "reward_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"event_key" text NOT NULL,
	"event_type" text NOT NULL,
	"problem_id" integer,
	"bond_delta" integer DEFAULT 0 NOT NULL,
	"treat_delta" integer DEFAULT 0 NOT NULL,
	"metadata" jsonb DEFAULT '{}'::jsonb,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "study_goals" (
	"user_id" text PRIMARY KEY NOT NULL,
	"target_date" date NOT NULL,
	"daily_new_target" integer DEFAULT 1 NOT NULL,
	"max_daily_new" integer DEFAULT 3 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "achievement_unlocks" ADD CONSTRAINT "achievement_unlocks_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_items" ADD CONSTRAINT "assignment_items_assignment_id_daily_assignments_id_fk" FOREIGN KEY ("assignment_id") REFERENCES "public"."daily_assignments"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "assignment_items" ADD CONSTRAINT "assignment_items_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "companion_inventory" ADD CONSTRAINT "companion_inventory_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "companion_profiles" ADD CONSTRAINT "companion_profiles_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_assignments" ADD CONSTRAINT "daily_assignments_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_schedules" ADD CONSTRAINT "review_schedules_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_schedules" ADD CONSTRAINT "review_schedules_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_events" ADD CONSTRAINT "reward_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reward_events" ADD CONSTRAINT "reward_events_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "study_goals" ADD CONSTRAINT "study_goals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "assignment_items_assignment_problem" ON "assignment_items" USING btree ("assignment_id","problem_id");--> statement-breakpoint
CREATE INDEX "assignment_items_assignment" ON "assignment_items" USING btree ("assignment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "daily_assignments_user_date" ON "daily_assignments" USING btree ("user_id","assignment_date");--> statement-breakpoint
CREATE INDEX "review_schedules_user_due" ON "review_schedules" USING btree ("user_id","due_date");--> statement-breakpoint
CREATE UNIQUE INDEX "reward_events_key" ON "reward_events" USING btree ("event_key");--> statement-breakpoint
CREATE INDEX "reward_events_user_time" ON "reward_events" USING btree ("user_id","occurred_at");
