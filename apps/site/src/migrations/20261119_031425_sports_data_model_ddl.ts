import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * WUWF Sports: the data model (2026-12-17). Three collections (`teams`, `games`, `standings`) and two columns on stories (`posts.game_id`, `posts.team_id`, and their `_posts_v` twins).
 * Written to sort EARLY, right after `production_feed_columns` and before `blocks_to_json` and every migration that reads or writes through the Local API (the first to fail without it was
 * `sponsor_pages_polish`, which deletes a locked-document row and so reads every collection's column in `payload_locked_documents_rels`): Payload reads and writes a document through the config as it is when
 * the migration runs, so a database built from the migrations alone (production at launch, a new station, `pnpm verify:migrations`) fails on a column the config has and the table lacks
 * (CLAUDE.md, "Database"). Every statement is re-runnable, so a database that already has it (Payload's push in development) is left alone. The ordinary-named
 * `20261217_183948_sports_data_model` carries the schema snapshot and nothing else.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DO $$ BEGIN
    CREATE TYPE "public"."enum_games_locked_fields" AS ENUM('startsAt', 'venue', 'status', 'result', 'media');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum_games_home_away" AS ENUM('home', 'away', 'neutral');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum_games_status" AS ENUM('scheduled', 'live', 'final', 'postponed', 'canceled', 'suspended');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum_games_result_outcome" AS ENUM('win', 'loss', 'tie');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum_games_media_mode" AS ENUM('wuwf-video', 'embed', 'external', 'audio', 'none');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum_games_box_score_source" AS ENUM('official', 'desk');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum_games_source" AS ENUM('feed', 'desk');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum_teams_gender" AS ENUM('women', 'men', 'coed');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum_teams_kind" AS ENUM('contest', 'meet');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum_standings_source" AS ENUM('feed', 'desk');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  CREATE TABLE IF NOT EXISTS "games_result_periods" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"uwf" numeric NOT NULL,
  	"opponent" numeric NOT NULL
  );
  CREATE TABLE IF NOT EXISTS "games_locked_fields" (
  	"order" integer NOT NULL,
  	"parent_id" integer NOT NULL,
  	"value" "enum_games_locked_fields",
  	"id" serial PRIMARY KEY NOT NULL
  );
  CREATE TABLE IF NOT EXISTS "games" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"team_id" integer NOT NULL,
  	"starts_at" timestamp(3) with time zone NOT NULL,
  	"all_day" boolean DEFAULT false,
  	"ends_at" timestamp(3) with time zone,
  	"opponent" varchar,
  	"event_name" varchar,
  	"home_away" "enum_games_home_away" DEFAULT 'home',
  	"venue" varchar,
  	"location" varchar,
  	"is_conference" boolean DEFAULT false,
  	"status" "enum_games_status" DEFAULT 'scheduled' NOT NULL,
  	"status_updated_at" timestamp(3) with time zone,
  	"result_uwf_score" numeric,
  	"result_opponent_score" numeric,
  	"result_outcome" "enum_games_result_outcome",
  	"result_note" varchar,
  	"meet_summary" varchar,
  	"meet_placement" numeric,
  	"meet_field_size" numeric,
  	"media_mode" "enum_games_media_mode" DEFAULT 'none',
  	"media_external_url" varchar,
  	"media_external_label" varchar,
  	"media_embed_url" varchar,
  	"media_audio_channel" varchar,
  	"tickets_url" varchar,
  	"live_blog_id" integer,
  	"box_score" jsonb,
  	"box_score_source" "enum_games_box_score_source",
  	"box_score_updated_at" timestamp(3) with time zone,
  	"source" "enum_games_source" DEFAULT 'desk' NOT NULL,
  	"athletics_game_id" varchar,
  	"season_label" varchar,
  	"needs_review" boolean DEFAULT false,
  	"review_note" varchar,
  	"feed_values" jsonb,
  	"feed_seen_at" timestamp(3) with time zone,
  	"label" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  CREATE TABLE IF NOT EXISTS "teams" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"slug" varchar NOT NULL,
  	"sport" varchar NOT NULL,
  	"gender" "enum_teams_gender" DEFAULT 'women' NOT NULL,
  	"kind" "enum_teams_kind" DEFAULT 'contest' NOT NULL,
  	"conference" varchar,
  	"active" boolean DEFAULT true,
  	"sort_order" numeric DEFAULT 100,
  	"summary" varchar,
  	"image_id" integer,
  	"athletics_sport_id" numeric,
  	"athletics_path" varchar,
  	"roster_url" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  CREATE TABLE IF NOT EXISTS "standings_columns" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL
  );
  CREATE TABLE IF NOT EXISTS "standings_rows_cells" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar
  );
  CREATE TABLE IF NOT EXISTS "standings_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"school" varchar NOT NULL
  );
  CREATE TABLE IF NOT EXISTS "standings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"team_id" integer NOT NULL,
  	"season_label" varchar NOT NULL,
  	"conference" varchar NOT NULL,
  	"highlight" varchar DEFAULT 'West Florida',
  	"source" "enum_standings_source" DEFAULT 'desk' NOT NULL,
  	"source_url" varchar,
  	"fetched_at" timestamp(3) with time zone,
  	"note" varchar,
  	"label" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "game_id" integer;
  ALTER TABLE "posts" ADD COLUMN IF NOT EXISTS "team_id" integer;
  ALTER TABLE "_posts_v" ADD COLUMN IF NOT EXISTS "version_game_id" integer;
  ALTER TABLE "_posts_v" ADD COLUMN IF NOT EXISTS "version_team_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "games_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "teams_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "standings_id" integer;
  DO $$ BEGIN
    ALTER TABLE "games_result_periods" ADD CONSTRAINT "games_result_periods_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "games_locked_fields" ADD CONSTRAINT "games_locked_fields_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "games" ADD CONSTRAINT "games_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "games" ADD CONSTRAINT "games_live_blog_id_posts_id_fk" FOREIGN KEY ("live_blog_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "teams" ADD CONSTRAINT "teams_image_id_media_id_fk" FOREIGN KEY ("image_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "standings_columns" ADD CONSTRAINT "standings_columns_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."standings"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "standings_rows_cells" ADD CONSTRAINT "standings_rows_cells_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."standings_rows"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "standings_rows" ADD CONSTRAINT "standings_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."standings"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "standings" ADD CONSTRAINT "standings_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  CREATE INDEX IF NOT EXISTS "games_result_periods_order_idx" ON "games_result_periods" USING btree ("_order");
  CREATE INDEX IF NOT EXISTS "games_result_periods_parent_id_idx" ON "games_result_periods" USING btree ("_parent_id");
  CREATE INDEX IF NOT EXISTS "games_locked_fields_order_idx" ON "games_locked_fields" USING btree ("order");
  CREATE INDEX IF NOT EXISTS "games_locked_fields_parent_idx" ON "games_locked_fields" USING btree ("parent_id");
  CREATE INDEX IF NOT EXISTS "games_team_idx" ON "games" USING btree ("team_id");
  CREATE INDEX IF NOT EXISTS "games_starts_at_idx" ON "games" USING btree ("starts_at");
  CREATE INDEX IF NOT EXISTS "games_status_idx" ON "games" USING btree ("status");
  CREATE INDEX IF NOT EXISTS "games_live_blog_idx" ON "games" USING btree ("live_blog_id");
  CREATE UNIQUE INDEX IF NOT EXISTS "games_athletics_game_id_idx" ON "games" USING btree ("athletics_game_id");
  CREATE INDEX IF NOT EXISTS "games_season_label_idx" ON "games" USING btree ("season_label");
  CREATE INDEX IF NOT EXISTS "games_needs_review_idx" ON "games" USING btree ("needs_review");
  CREATE INDEX IF NOT EXISTS "games_label_idx" ON "games" USING btree ("label");
  CREATE INDEX IF NOT EXISTS "games_updated_at_idx" ON "games" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "games_created_at_idx" ON "games" USING btree ("created_at");
  CREATE UNIQUE INDEX IF NOT EXISTS "teams_slug_idx" ON "teams" USING btree ("slug");
  CREATE INDEX IF NOT EXISTS "teams_sport_idx" ON "teams" USING btree ("sport");
  CREATE INDEX IF NOT EXISTS "teams_conference_idx" ON "teams" USING btree ("conference");
  CREATE INDEX IF NOT EXISTS "teams_image_idx" ON "teams" USING btree ("image_id");
  CREATE INDEX IF NOT EXISTS "teams_athletics_sport_id_idx" ON "teams" USING btree ("athletics_sport_id");
  CREATE INDEX IF NOT EXISTS "teams_updated_at_idx" ON "teams" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "teams_created_at_idx" ON "teams" USING btree ("created_at");
  CREATE INDEX IF NOT EXISTS "standings_columns_order_idx" ON "standings_columns" USING btree ("_order");
  CREATE INDEX IF NOT EXISTS "standings_columns_parent_id_idx" ON "standings_columns" USING btree ("_parent_id");
  CREATE INDEX IF NOT EXISTS "standings_rows_cells_order_idx" ON "standings_rows_cells" USING btree ("_order");
  CREATE INDEX IF NOT EXISTS "standings_rows_cells_parent_id_idx" ON "standings_rows_cells" USING btree ("_parent_id");
  CREATE INDEX IF NOT EXISTS "standings_rows_order_idx" ON "standings_rows" USING btree ("_order");
  CREATE INDEX IF NOT EXISTS "standings_rows_parent_id_idx" ON "standings_rows" USING btree ("_parent_id");
  CREATE INDEX IF NOT EXISTS "standings_team_idx" ON "standings" USING btree ("team_id");
  CREATE INDEX IF NOT EXISTS "standings_season_label_idx" ON "standings" USING btree ("season_label");
  CREATE INDEX IF NOT EXISTS "standings_updated_at_idx" ON "standings" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "standings_created_at_idx" ON "standings" USING btree ("created_at");
  DO $$ BEGIN
    ALTER TABLE "posts" ADD CONSTRAINT "posts_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "posts" ADD CONSTRAINT "posts_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_game_id_games_id_fk" FOREIGN KEY ("version_game_id") REFERENCES "public"."games"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_posts_v" ADD CONSTRAINT "_posts_v_version_team_id_teams_id_fk" FOREIGN KEY ("version_team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_games_fk" FOREIGN KEY ("games_id") REFERENCES "public"."games"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_teams_fk" FOREIGN KEY ("teams_id") REFERENCES "public"."teams"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_standings_fk" FOREIGN KEY ("standings_id") REFERENCES "public"."standings"("id") ON DELETE cascade ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  CREATE INDEX IF NOT EXISTS "posts_game_idx" ON "posts" USING btree ("game_id");
  CREATE INDEX IF NOT EXISTS "posts_team_idx" ON "posts" USING btree ("team_id");
  CREATE INDEX IF NOT EXISTS "_posts_v_version_version_game_idx" ON "_posts_v" USING btree ("version_game_id");
  CREATE INDEX IF NOT EXISTS "_posts_v_version_version_team_idx" ON "_posts_v" USING btree ("version_team_id");
  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_games_id_idx" ON "payload_locked_documents_rels" USING btree ("games_id");
  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_teams_id_idx" ON "payload_locked_documents_rels" USING btree ("teams_id");
  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_standings_id_idx" ON "payload_locked_documents_rels" USING btree ("standings_id");`)
}

/** The tables and columns go; the enum types go with them. Written by hand to be re-runnable (the generated down is not). */
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "posts" DROP CONSTRAINT IF EXISTS "posts_game_id_games_id_fk";
  ALTER TABLE "posts" DROP CONSTRAINT IF EXISTS "posts_team_id_teams_id_fk";
  ALTER TABLE "_posts_v" DROP CONSTRAINT IF EXISTS "_posts_v_version_game_id_games_id_fk";
  ALTER TABLE "_posts_v" DROP CONSTRAINT IF EXISTS "_posts_v_version_team_id_teams_id_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_games_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_teams_fk";
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_standings_fk";
  DROP INDEX IF EXISTS "posts_game_idx";
  DROP INDEX IF EXISTS "posts_team_idx";
  DROP INDEX IF EXISTS "_posts_v_version_version_game_idx";
  DROP INDEX IF EXISTS "_posts_v_version_version_team_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_games_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_teams_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_standings_id_idx";
  ALTER TABLE "posts" DROP COLUMN IF EXISTS "game_id";
  ALTER TABLE "posts" DROP COLUMN IF EXISTS "team_id";
  ALTER TABLE "_posts_v" DROP COLUMN IF EXISTS "version_game_id";
  ALTER TABLE "_posts_v" DROP COLUMN IF EXISTS "version_team_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "games_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "teams_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "standings_id";
  DROP TABLE IF EXISTS "games_result_periods" CASCADE;
  DROP TABLE IF EXISTS "games_locked_fields" CASCADE;
  DROP TABLE IF EXISTS "games" CASCADE;
  DROP TABLE IF EXISTS "teams" CASCADE;
  DROP TABLE IF EXISTS "standings_columns" CASCADE;
  DROP TABLE IF EXISTS "standings_rows_cells" CASCADE;
  DROP TABLE IF EXISTS "standings_rows" CASCADE;
  DROP TABLE IF EXISTS "standings" CASCADE;
  DROP TYPE IF EXISTS "public"."enum_games_locked_fields";
  DROP TYPE IF EXISTS "public"."enum_games_home_away";
  DROP TYPE IF EXISTS "public"."enum_games_status";
  DROP TYPE IF EXISTS "public"."enum_games_result_outcome";
  DROP TYPE IF EXISTS "public"."enum_games_media_mode";
  DROP TYPE IF EXISTS "public"."enum_games_box_score_source";
  DROP TYPE IF EXISTS "public"."enum_games_source";
  DROP TYPE IF EXISTS "public"."enum_teams_gender";
  DROP TYPE IF EXISTS "public"."enum_teams_kind";
  DROP TYPE IF EXISTS "public"."enum_standings_source";`)
}
