import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * The pages columns behind templates (owner, 2026-12-08; `PAGE-BLOCKS.md` → Templates): the five template sets as values of `pages.page_set`, and the record a page in one of them
 * names (`pages.section_id`, `topic_id`, `person_id`, `fellowship_id`; a show page uses `show_id`), with their `_pages_v` twins. Written to sort EARLY, beside the other pages
 * columns, for the reason `20261119_031423_show_home_page_columns` gives: later migrations write pages through the Local API, through the config as it is when they run, so a
 * database built from the migrations alone would fail on a column the config has and the table lacks. Everything is `IF NOT EXISTS`, so a database that already has it (Payload's
 * push in development) is left alone. `20261209_*_page_templates` carries the schema snapshot and writes the five starter templates.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TYPE "public"."enum_pages_page_set" ADD VALUE IF NOT EXISTS 'section';
  ALTER TYPE "public"."enum__pages_v_version_page_set" ADD VALUE IF NOT EXISTS 'section';
  ALTER TYPE "public"."enum_pages_page_set" ADD VALUE IF NOT EXISTS 'topic';
  ALTER TYPE "public"."enum__pages_v_version_page_set" ADD VALUE IF NOT EXISTS 'topic';
  ALTER TYPE "public"."enum_pages_page_set" ADD VALUE IF NOT EXISTS 'person';
  ALTER TYPE "public"."enum__pages_v_version_page_set" ADD VALUE IF NOT EXISTS 'person';
  ALTER TYPE "public"."enum_pages_page_set" ADD VALUE IF NOT EXISTS 'show';
  ALTER TYPE "public"."enum__pages_v_version_page_set" ADD VALUE IF NOT EXISTS 'show';
  ALTER TYPE "public"."enum_pages_page_set" ADD VALUE IF NOT EXISTS 'fellowship';
  ALTER TYPE "public"."enum__pages_v_version_page_set" ADD VALUE IF NOT EXISTS 'fellowship';
  ALTER TABLE "pages" ADD COLUMN IF NOT EXISTS "section_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN IF NOT EXISTS "version_section_id" integer;
  ALTER TABLE "pages" ADD COLUMN IF NOT EXISTS "topic_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN IF NOT EXISTS "version_topic_id" integer;
  ALTER TABLE "pages" ADD COLUMN IF NOT EXISTS "person_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN IF NOT EXISTS "version_person_id" integer;
  ALTER TABLE "pages" ADD COLUMN IF NOT EXISTS "fellowship_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN IF NOT EXISTS "version_fellowship_id" integer;
  DO $$ BEGIN
    ALTER TABLE "pages" ADD CONSTRAINT "pages_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_section_id_sections_id_fk" FOREIGN KEY ("version_section_id") REFERENCES "public"."sections"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "pages" ADD CONSTRAINT "pages_topic_id_categories_id_fk" FOREIGN KEY ("topic_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_topic_id_categories_id_fk" FOREIGN KEY ("version_topic_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "pages" ADD CONSTRAINT "pages_person_id_contributors_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."contributors"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_person_id_contributors_id_fk" FOREIGN KEY ("version_person_id") REFERENCES "public"."contributors"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "pages" ADD CONSTRAINT "pages_fellowship_id_fellowships_id_fk" FOREIGN KEY ("fellowship_id") REFERENCES "public"."fellowships"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_fellowship_id_fellowships_id_fk" FOREIGN KEY ("version_fellowship_id") REFERENCES "public"."fellowships"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  CREATE INDEX IF NOT EXISTS "pages_section_idx" ON "pages" USING btree ("section_id");
  CREATE INDEX IF NOT EXISTS "_pages_v_version_version_section_idx" ON "_pages_v" USING btree ("version_section_id");
  CREATE INDEX IF NOT EXISTS "pages_topic_idx" ON "pages" USING btree ("topic_id");
  CREATE INDEX IF NOT EXISTS "_pages_v_version_version_topic_idx" ON "_pages_v" USING btree ("version_topic_id");
  CREATE INDEX IF NOT EXISTS "pages_person_idx" ON "pages" USING btree ("person_id");
  CREATE INDEX IF NOT EXISTS "_pages_v_version_version_person_idx" ON "_pages_v" USING btree ("version_person_id");
  CREATE INDEX IF NOT EXISTS "pages_fellowship_idx" ON "pages" USING btree ("fellowship_id");
  CREATE INDEX IF NOT EXISTS "_pages_v_version_version_fellowship_idx" ON "_pages_v" USING btree ("version_fellowship_id");`)
}

/** The page set values stay: Postgres cannot drop a value from an enum, and an unused value is harmless. */
export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX IF EXISTS "pages_section_idx";
  DROP INDEX IF EXISTS "_pages_v_version_version_section_idx";
  ALTER TABLE "pages" DROP CONSTRAINT IF EXISTS "pages_section_id_sections_id_fk";
  ALTER TABLE "_pages_v" DROP CONSTRAINT IF EXISTS "_pages_v_version_section_id_sections_id_fk";
  ALTER TABLE "pages" DROP COLUMN IF EXISTS "section_id";
  ALTER TABLE "_pages_v" DROP COLUMN IF EXISTS "version_section_id";
  DROP INDEX IF EXISTS "pages_topic_idx";
  DROP INDEX IF EXISTS "_pages_v_version_version_topic_idx";
  ALTER TABLE "pages" DROP CONSTRAINT IF EXISTS "pages_topic_id_categories_id_fk";
  ALTER TABLE "_pages_v" DROP CONSTRAINT IF EXISTS "_pages_v_version_topic_id_categories_id_fk";
  ALTER TABLE "pages" DROP COLUMN IF EXISTS "topic_id";
  ALTER TABLE "_pages_v" DROP COLUMN IF EXISTS "version_topic_id";
  DROP INDEX IF EXISTS "pages_person_idx";
  DROP INDEX IF EXISTS "_pages_v_version_version_person_idx";
  ALTER TABLE "pages" DROP CONSTRAINT IF EXISTS "pages_person_id_contributors_id_fk";
  ALTER TABLE "_pages_v" DROP CONSTRAINT IF EXISTS "_pages_v_version_person_id_contributors_id_fk";
  ALTER TABLE "pages" DROP COLUMN IF EXISTS "person_id";
  ALTER TABLE "_pages_v" DROP COLUMN IF EXISTS "version_person_id";
  DROP INDEX IF EXISTS "pages_fellowship_idx";
  DROP INDEX IF EXISTS "_pages_v_version_version_fellowship_idx";
  ALTER TABLE "pages" DROP CONSTRAINT IF EXISTS "pages_fellowship_id_fellowships_id_fk";
  ALTER TABLE "_pages_v" DROP CONSTRAINT IF EXISTS "_pages_v_version_fellowship_id_fellowships_id_fk";
  ALTER TABLE "pages" DROP COLUMN IF EXISTS "fellowship_id";
  ALTER TABLE "_pages_v" DROP COLUMN IF EXISTS "version_fellowship_id";`)
}
