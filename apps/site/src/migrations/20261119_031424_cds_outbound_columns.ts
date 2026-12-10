import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Sharing WUWF's stories with public radio through NPR's CDS (`CDS-DISTRIBUTION.md`, built 2026-12-10): the story's "Share with public radio"
 * group and `editorial_modified_at`, the rights answer and the two NPR crops on pictures, the rights answer on audio, the Site settings for
 * sending, the `cds_deliveries` collection, and Payload's job concurrency key (`jobs.enableConcurrencyControl`, so a story's waiting update is
 * replaced by a newer one).
 *
 * Written to sort EARLY, before `blocks_to_json` and every migration that reads or writes through the Local API, on purpose (CLAUDE.md,
 * "Database"): Payload reads a document through the config as it is when a migration runs, so a `posts`, `media` or `site_settings` column
 * added at the end of the history would break those migrations on a database built from the migrations alone (production at launch, a new
 * station, `pnpm verify:migrations`). Every statement is `IF NOT EXISTS`. The schema snapshot is carried by `20261210_170246_cds_outbound`.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DO $$ BEGIN CREATE TYPE "public"."enum_cds_deliveries_status" AS ENUM('not-eligible', 'pending', 'sent', 'dry-run', 'removed', 'failed'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN CREATE TYPE "public"."enum_media_rights" AS ENUM('yes', 'no', 'unknown'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN CREATE TYPE "public"."enum_audio_rights" AS ENUM('yes', 'no', 'unknown'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN CREATE TYPE "public"."enum_site_settings_cds_outbound" AS ENUM('off', 'dryRun', 'send'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  ALTER TYPE "public"."enum_payload_jobs_log_task_slug" ADD VALUE IF NOT EXISTS 'cdsSync' BEFORE 'schedulePublish';
  ALTER TYPE "public"."enum_payload_jobs_task_slug" ADD VALUE IF NOT EXISTS 'cdsSync' BEFORE 'schedulePublish';
  CREATE TABLE IF NOT EXISTS "cds_deliveries" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"post_id" integer,
  	"document_id" varchar,
  	"legacy_id" varchar,
  	"status" "enum_cds_deliveries_status" DEFAULT 'pending' NOT NULL,
  	"last_sent_at" timestamp(3) with time zone,
  	"last_sent_hash" varchar,
  	"message" varchar,
  	"document" jsonb,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "distribution_share" boolean;
  ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "distribution_offer_to_npr_apps" boolean;
  ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "distribution_feature_in_npr_apps" boolean;
  ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "distribution_recommend_until" timestamp(3) with time zone;
  ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "distribution_appeal" boolean;
  ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "editorial_modified_at" timestamp(3) with time zone;
  ALTER TABLE "_posts_v" ADD COLUMN IF NOT EXISTS "version_distribution_share" boolean;
  ALTER TABLE "_posts_v" ADD COLUMN IF NOT EXISTS "version_distribution_offer_to_npr_apps" boolean;
  ALTER TABLE "_posts_v" ADD COLUMN IF NOT EXISTS "version_distribution_feature_in_npr_apps" boolean;
  ALTER TABLE "_posts_v" ADD COLUMN IF NOT EXISTS "version_distribution_recommend_until" timestamp(3) with time zone;
  ALTER TABLE "_posts_v" ADD COLUMN IF NOT EXISTS "version_distribution_appeal" boolean;
  ALTER TABLE "_posts_v" ADD COLUMN IF NOT EXISTS "version_editorial_modified_at" timestamp(3) with time zone;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "rights" "enum_media_rights";
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_wide_url" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_wide_width" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_wide_height" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_wide_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_wide_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_wide_filename" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_square_large_url" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_square_large_width" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_square_large_height" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_square_large_mime_type" varchar;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_square_large_filesize" numeric;
  ALTER TABLE "media" ADD COLUMN IF NOT EXISTS "sizes_square_large_filename" varchar;
  ALTER TABLE "audio" ADD COLUMN IF NOT EXISTS "rights" "enum_audio_rights";
  ALTER TABLE "payload_jobs" ADD COLUMN IF NOT EXISTS "concurrency_key" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "cds_deliveries_id" integer;
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "cds_outbound" "enum_site_settings_cds_outbound" DEFAULT 'off';
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "cds_service_id" varchar;
  ALTER TABLE "site_settings" ADD COLUMN IF NOT EXISTS "cds_document_prefix" varchar;
  DO $$ BEGIN ALTER TABLE "cds_deliveries" ADD CONSTRAINT "cds_deliveries_post_id_posts_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_cds_deliveries_fk" FOREIGN KEY ("cds_deliveries_id") REFERENCES "public"."cds_deliveries"("id") ON DELETE cascade ON UPDATE no action; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  CREATE UNIQUE INDEX IF NOT EXISTS "cds_deliveries_post_idx" ON "cds_deliveries" USING btree ("post_id");
  CREATE UNIQUE INDEX IF NOT EXISTS "cds_deliveries_document_id_idx" ON "cds_deliveries" USING btree ("document_id");
  CREATE INDEX IF NOT EXISTS "cds_deliveries_legacy_id_idx" ON "cds_deliveries" USING btree ("legacy_id");
  CREATE INDEX IF NOT EXISTS "cds_deliveries_updated_at_idx" ON "cds_deliveries" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "cds_deliveries_created_at_idx" ON "cds_deliveries" USING btree ("created_at");
  CREATE INDEX IF NOT EXISTS "media_sizes_wide_sizes_wide_filename_idx" ON "media" USING btree ("sizes_wide_filename");
  CREATE INDEX IF NOT EXISTS "media_sizes_square_large_sizes_square_large_filename_idx" ON "media" USING btree ("sizes_square_large_filename");
  CREATE INDEX IF NOT EXISTS "payload_jobs_concurrency_key_idx" ON "payload_jobs" USING btree ("concurrency_key");
  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_cds_deliveries_id_idx" ON "payload_locked_documents_rels" USING btree ("cds_deliveries_id");`)
}

/**
 * Removes all of it. The job enums lose only `cdsSync`: they are rebuilt from the labels they hold now, so the values later migrations added
 * (`analyticsRollup`) survive when this is rolled back on its own. Waiting or logged `cdsSync` jobs are deleted first.
 */
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP TABLE IF EXISTS "cds_deliveries" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "cds_deliveries_id";
  DELETE FROM "payload_jobs_log" WHERE "task_slug"::text = 'cdsSync';
  DELETE FROM "payload_jobs" WHERE "task_slug"::text = 'cdsSync';
  DO $$
  DECLARE t text; labels text;
  BEGIN
    FOREACH t IN ARRAY ARRAY['enum_payload_jobs_log_task_slug', 'enum_payload_jobs_task_slug'] LOOP
      SELECT string_agg(quote_literal(e.enumlabel), ', ' ORDER BY e.enumsortorder) INTO labels
        FROM pg_enum e JOIN pg_type ty ON ty.oid = e.enumtypid WHERE ty.typname = t AND e.enumlabel <> 'cdsSync';
      EXECUTE format('ALTER TYPE public.%I RENAME TO %I', t, t || '_old');
      EXECUTE format('CREATE TYPE public.%I AS ENUM(%s)', t, labels);
    END LOOP;
  END $$;
  ALTER TABLE "payload_jobs_log" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_log_task_slug" USING "task_slug"::text::"public"."enum_payload_jobs_log_task_slug";
  ALTER TABLE "payload_jobs" ALTER COLUMN "task_slug" SET DATA TYPE "public"."enum_payload_jobs_task_slug" USING "task_slug"::text::"public"."enum_payload_jobs_task_slug";
  DROP TYPE "public"."enum_payload_jobs_log_task_slug_old";
  DROP TYPE "public"."enum_payload_jobs_task_slug_old";
  DROP INDEX IF EXISTS "media_sizes_wide_sizes_wide_filename_idx";
  DROP INDEX IF EXISTS "media_sizes_square_large_sizes_square_large_filename_idx";
  DROP INDEX IF EXISTS "payload_jobs_concurrency_key_idx";
  ALTER TABLE "posts" DROP COLUMN IF EXISTS "distribution_share";
  ALTER TABLE "posts" DROP COLUMN IF EXISTS "distribution_offer_to_npr_apps";
  ALTER TABLE "posts" DROP COLUMN IF EXISTS "distribution_feature_in_npr_apps";
  ALTER TABLE "posts" DROP COLUMN IF EXISTS "distribution_recommend_until";
  ALTER TABLE "posts" DROP COLUMN IF EXISTS "distribution_appeal";
  ALTER TABLE "posts" DROP COLUMN IF EXISTS "editorial_modified_at";
  ALTER TABLE "_posts_v" DROP COLUMN IF EXISTS "version_distribution_share";
  ALTER TABLE "_posts_v" DROP COLUMN IF EXISTS "version_distribution_offer_to_npr_apps";
  ALTER TABLE "_posts_v" DROP COLUMN IF EXISTS "version_distribution_feature_in_npr_apps";
  ALTER TABLE "_posts_v" DROP COLUMN IF EXISTS "version_distribution_recommend_until";
  ALTER TABLE "_posts_v" DROP COLUMN IF EXISTS "version_distribution_appeal";
  ALTER TABLE "_posts_v" DROP COLUMN IF EXISTS "version_editorial_modified_at";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "rights";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_wide_url";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_wide_width";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_wide_height";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_wide_mime_type";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_wide_filesize";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_wide_filename";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_square_large_url";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_square_large_width";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_square_large_height";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_square_large_mime_type";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_square_large_filesize";
  ALTER TABLE "media" DROP COLUMN IF EXISTS "sizes_square_large_filename";
  ALTER TABLE "audio" DROP COLUMN IF EXISTS "rights";
  ALTER TABLE "payload_jobs" DROP COLUMN IF EXISTS "concurrency_key";
  ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "cds_outbound";
  ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "cds_service_id";
  ALTER TABLE "site_settings" DROP COLUMN IF EXISTS "cds_document_prefix";
  DROP TYPE IF EXISTS "public"."enum_cds_deliveries_status";
  DROP TYPE IF EXISTS "public"."enum_media_rights";
  DROP TYPE IF EXISTS "public"."enum_audio_rights";
  DROP TYPE IF EXISTS "public"."enum_site_settings_cds_outbound";`)
}
