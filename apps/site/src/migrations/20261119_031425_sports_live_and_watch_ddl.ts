import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * WUWF Sports, part two (2026-12-18): the desk's live updates (`game_updates`) and the game and team a short video can belong to (`clips.game_id`, `clips.team_id`, and their `_clips_v`
 * twins). Sorted right after the data-model DDL, for the same reason: Payload reads and writes through the config as it is when a migration runs, so a database built from the migrations
 * alone needs these before any migration that touches the Local API (CLAUDE.md, "Database"). Every statement is re-runnable. The ordinary-named `20261218_011346_sports_live_and_watch`
 * carries the schema snapshot and nothing else.
 */
const fk = (table: string, name: string, column: string, target: string, onDelete: 'set null' | 'cascade' = 'set null') => `
  DO $$ BEGIN
    ALTER TABLE "${table}" ADD CONSTRAINT "${name}" FOREIGN KEY ("${column}") REFERENCES "public"."${target}"("id") ON DELETE ${onDelete} ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;`

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql.raw(`
  CREATE TABLE IF NOT EXISTS "game_updates" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"game_id" integer NOT NULL,
  	"clock" varchar,
  	"headline" varchar NOT NULL,
  	"text" varchar,
  	"author" varchar,
  	"posted_at" timestamp(3) with time zone NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  ALTER TABLE "clips" ADD COLUMN IF NOT EXISTS "game_id" integer;
  ALTER TABLE "clips" ADD COLUMN IF NOT EXISTS "team_id" integer;
  ALTER TABLE "_clips_v" ADD COLUMN IF NOT EXISTS "version_game_id" integer;
  ALTER TABLE "_clips_v" ADD COLUMN IF NOT EXISTS "version_team_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "game_updates_id" integer;
  ${fk('game_updates', 'game_updates_game_id_games_id_fk', 'game_id', 'games')}
  ${fk('clips', 'clips_game_id_games_id_fk', 'game_id', 'games')}
  ${fk('clips', 'clips_team_id_teams_id_fk', 'team_id', 'teams')}
  ${fk('_clips_v', '_clips_v_version_game_id_games_id_fk', 'version_game_id', 'games')}
  ${fk('_clips_v', '_clips_v_version_team_id_teams_id_fk', 'version_team_id', 'teams')}
  ${fk('payload_locked_documents_rels', 'payload_locked_documents_rels_game_updates_fk', 'game_updates_id', 'game_updates', 'cascade')}
  CREATE INDEX IF NOT EXISTS "game_updates_game_idx" ON "game_updates" USING btree ("game_id");
  CREATE INDEX IF NOT EXISTS "game_updates_posted_at_idx" ON "game_updates" USING btree ("posted_at");
  CREATE INDEX IF NOT EXISTS "game_updates_updated_at_idx" ON "game_updates" USING btree ("updated_at");
  CREATE INDEX IF NOT EXISTS "game_updates_created_at_idx" ON "game_updates" USING btree ("created_at");
  CREATE INDEX IF NOT EXISTS "clips_game_idx" ON "clips" USING btree ("game_id");
  CREATE INDEX IF NOT EXISTS "clips_team_idx" ON "clips" USING btree ("team_id");
  CREATE INDEX IF NOT EXISTS "_clips_v_version_version_game_idx" ON "_clips_v" USING btree ("version_game_id");
  CREATE INDEX IF NOT EXISTS "_clips_v_version_version_team_idx" ON "_clips_v" USING btree ("version_team_id");
  CREATE INDEX IF NOT EXISTS "payload_locked_documents_rels_game_updates_id_idx" ON "payload_locked_documents_rels" USING btree ("game_updates_id");`))
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "game_updates_id";
  ALTER TABLE "_clips_v" DROP COLUMN IF EXISTS "version_game_id";
  ALTER TABLE "_clips_v" DROP COLUMN IF EXISTS "version_team_id";
  ALTER TABLE "clips" DROP COLUMN IF EXISTS "game_id";
  ALTER TABLE "clips" DROP COLUMN IF EXISTS "team_id";
  DROP TABLE IF EXISTS "game_updates" CASCADE;`)
}
