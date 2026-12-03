import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// The Analytics screens' daily totals (`src/db/analyticsDays.ts`, `ANALYTICS.md`, "Rollup") and the rollup job's task slug.

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE 'analyticsRollup' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE 'analyticsRollup' BEFORE 'schedulePublish';
  CREATE TABLE "analytics_content_days" (
  	"id" bigserial PRIMARY KEY NOT NULL,
  	"day" date NOT NULL,
  	"environment" text NOT NULL,
  	"source" text NOT NULL,
  	"content_type" text NOT NULL,
  	"content_id" integer NOT NULL,
  	"views" integer DEFAULT 0 NOT NULL,
  	"uniques" integer DEFAULT 0 NOT NULL,
  	"quality_views" integer DEFAULT 0 NOT NULL,
  	"attention_views" integer DEFAULT 0 NOT NULL,
  	"read_seconds" bigint DEFAULT 0 NOT NULL,
  	"listen_seconds" bigint DEFAULT 0 NOT NULL,
  	"watch_seconds" bigint DEFAULT 0 NOT NULL,
  	"scroll_pct_sum" bigint DEFAULT 0 NOT NULL,
  	"engaged_reads" integer DEFAULT 0 NOT NULL,
  	"audio_starts" integer DEFAULT 0 NOT NULL,
  	"audio_completes" integer DEFAULT 0 NOT NULL,
  	"video_starts" integer DEFAULT 0 NOT NULL,
  	"video_completes" integer DEFAULT 0 NOT NULL,
  	"appeals_seen" integer DEFAULT 0 NOT NULL,
  	"appeals_clicked" integer DEFAULT 0 NOT NULL,
  	"support_sessions" integer DEFAULT 0 NOT NULL,
  	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "analytics_content_days_key" UNIQUE("day","environment","source","content_type","content_id")
  );
  
  CREATE TABLE "analytics_site_days" (
  	"id" bigserial PRIMARY KEY NOT NULL,
  	"day" date NOT NULL,
  	"environment" text NOT NULL,
  	"source" text NOT NULL,
  	"dimension" text NOT NULL,
  	"value" text NOT NULL,
  	"views" integer DEFAULT 0 NOT NULL,
  	"uniques" integer DEFAULT 0 NOT NULL,
  	"sessions" integer DEFAULT 0 NOT NULL,
  	"recirculated" integer DEFAULT 0 NOT NULL,
  	"quality_views" integer DEFAULT 0 NOT NULL,
  	"read_seconds" bigint DEFAULT 0 NOT NULL,
  	"listen_seconds" bigint DEFAULT 0 NOT NULL,
  	"watch_seconds" bigint DEFAULT 0 NOT NULL,
  	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "analytics_site_days_key" UNIQUE("day","environment","source","dimension","value")
  );
  
  CREATE TABLE "analytics_support_days" (
  	"id" bigserial PRIMARY KEY NOT NULL,
  	"day" date NOT NULL,
  	"environment" text NOT NULL,
  	"dimension" text NOT NULL,
  	"value" text NOT NULL,
  	"appeals_seen" integer DEFAULT 0 NOT NULL,
  	"appeals_clicked" integer DEFAULT 0 NOT NULL,
  	"give_visits" integer DEFAULT 0 NOT NULL,
  	"form_clicks" integer DEFAULT 0 NOT NULL,
  	"sessions" integer DEFAULT 0 NOT NULL,
  	"trailing_mean" double precision,
  	"history_days" integer,
  	"surge" boolean,
  	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "analytics_support_days_key" UNIQUE("day","environment","dimension","value")
  );
  
  CREATE INDEX "analytics_content_days_content_idx" ON "analytics_content_days" USING btree ("content_type","content_id","day");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   -- The enum loses a value: jobs and log rows of that task go first, or the type change fails on them.
  DELETE FROM "payload_jobs_log" WHERE "task_slug" = 'analyticsRollup';
  DELETE FROM "payload_jobs" WHERE "task_slug" = 'analyticsRollup';
  DROP TABLE "analytics_content_days" CASCADE;
  DROP TABLE "analytics_site_days" CASCADE;
  DROP TABLE "analytics_support_days" CASCADE;
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_log_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_log_task_slug" AS ENUM('inline', 'schedulePublish');
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE text;
  DROP TYPE "public"."enum_payload_jobs_task_slug";
  CREATE TYPE "public"."enum_payload_jobs_task_slug" AS ENUM('inline', 'schedulePublish');
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::"public"."enum_payload_jobs_task_slug";`)
}
