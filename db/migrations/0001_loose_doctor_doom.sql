ALTER TABLE "notification_settings" ADD COLUMN "send_times" jsonb DEFAULT '["08:00"]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_settings" ADD COLUMN "qstash_schedule_ids" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
-- Backfill the new array columns from the old single-value columns
UPDATE "notification_settings" SET "send_times" = jsonb_build_array("send_time");--> statement-breakpoint
UPDATE "notification_settings" SET "qstash_schedule_ids" = jsonb_build_array("qstash_schedule_id") WHERE "qstash_schedule_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "notification_settings" DROP COLUMN "send_time";--> statement-breakpoint
ALTER TABLE "notification_settings" DROP COLUMN "qstash_schedule_id";