CREATE TABLE "canonical_lists" (
	"key" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"source_url" text NOT NULL,
	"version" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "canonical_problems" (
	"list_key" text NOT NULL,
	"ordering" integer NOT NULL,
	"leetcode_id" integer,
	"slug" text NOT NULL,
	"title" text NOT NULL,
	"topic" text NOT NULL,
	"difficulty" text,
	CONSTRAINT "canonical_problems_list_key_ordering_pk" PRIMARY KEY("list_key","ordering")
);
--> statement-breakpoint
CREATE TABLE "review_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"problem_id" integer,
	"item_type" text DEFAULT 'problem' NOT NULL,
	"topic" text,
	"title" text NOT NULL,
	"due_date" timestamp with time zone DEFAULT now() NOT NULL,
	"interval_days" integer DEFAULT 0 NOT NULL,
	"ease" integer DEFAULT 250 NOT NULL,
	"repetitions" integer DEFAULT 0 NOT NULL,
	"lapses" integer DEFAULT 0 NOT NULL,
	"suspended" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "review_events" (
	"id" serial PRIMARY KEY NOT NULL,
	"review_item_id" integer NOT NULL,
	"user_id" text NOT NULL,
	"rating" text NOT NULL,
	"reviewed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"previous_due_date" timestamp with time zone,
	"next_due_date" timestamp with time zone NOT NULL,
	"previous_interval_days" integer DEFAULT 0 NOT NULL,
	"next_interval_days" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "canonical_problems" ADD CONSTRAINT "canonical_problems_list_key_canonical_lists_key_fk" FOREIGN KEY ("list_key") REFERENCES "public"."canonical_lists"("key") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "review_items" ADD CONSTRAINT "review_items_problem_id_problems_id_fk" FOREIGN KEY ("problem_id") REFERENCES "public"."problems"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "review_events" ADD CONSTRAINT "review_events_review_item_id_review_items_id_fk" FOREIGN KEY ("review_item_id") REFERENCES "public"."review_items"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "review_events" ADD CONSTRAINT "review_events_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "canonical_problem_slug" ON "canonical_problems" USING btree ("slug");
--> statement-breakpoint
CREATE INDEX "canonical_problem_lc_id" ON "canonical_problems" USING btree ("leetcode_id");
--> statement-breakpoint
CREATE INDEX "review_items_user_due" ON "review_items" USING btree ("user_id","due_date");
--> statement-breakpoint
CREATE UNIQUE INDEX "review_items_user_problem" ON "review_items" USING btree ("user_id","problem_id");
--> statement-breakpoint
CREATE UNIQUE INDEX "review_items_user_concept" ON "review_items" USING btree ("user_id","item_type","topic","title");
--> statement-breakpoint
CREATE INDEX "review_events_user_time" ON "review_events" USING btree ("user_id","reviewed_at");
--> statement-breakpoint
CREATE INDEX "review_events_item_time" ON "review_events" USING btree ("review_item_id","reviewed_at");
