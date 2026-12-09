import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * The record a template's preview draws it with (`pages.preview_section_id`, `preview_topic_id`, `preview_person_id`, `preview_show_id`, `preview_fellowship_id`, and their
 * `_pages_v` twins; `lib/page-templates/preview.ts`). Only the admin's preview reads them. Written to sort EARLY, beside `20261119_031426_page_template_columns`, for the reason
 * `20261119_031423_show_home_page_columns` gives, and `IF NOT EXISTS` throughout. `20261209_*_template_preview` carries the schema snapshot.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "pages" ADD COLUMN IF NOT EXISTS "preview_section_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN IF NOT EXISTS "version_preview_section_id" integer;
  ALTER TABLE "pages" ADD COLUMN IF NOT EXISTS "preview_topic_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN IF NOT EXISTS "version_preview_topic_id" integer;
  ALTER TABLE "pages" ADD COLUMN IF NOT EXISTS "preview_person_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN IF NOT EXISTS "version_preview_person_id" integer;
  ALTER TABLE "pages" ADD COLUMN IF NOT EXISTS "preview_show_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN IF NOT EXISTS "version_preview_show_id" integer;
  ALTER TABLE "pages" ADD COLUMN IF NOT EXISTS "preview_fellowship_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN IF NOT EXISTS "version_preview_fellowship_id" integer;
  DO $$ BEGIN
    ALTER TABLE "pages" ADD CONSTRAINT "pages_preview_section_id_sections_id_fk" FOREIGN KEY ("preview_section_id") REFERENCES "public"."sections"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_preview_section_id_sections_id_fk" FOREIGN KEY ("version_preview_section_id") REFERENCES "public"."sections"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "pages" ADD CONSTRAINT "pages_preview_topic_id_categories_id_fk" FOREIGN KEY ("preview_topic_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_preview_topic_id_categories_id_fk" FOREIGN KEY ("version_preview_topic_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "pages" ADD CONSTRAINT "pages_preview_person_id_contributors_id_fk" FOREIGN KEY ("preview_person_id") REFERENCES "public"."contributors"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_preview_person_id_contributors_id_fk" FOREIGN KEY ("version_preview_person_id") REFERENCES "public"."contributors"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "pages" ADD CONSTRAINT "pages_preview_show_id_productions_id_fk" FOREIGN KEY ("preview_show_id") REFERENCES "public"."productions"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_preview_show_id_productions_id_fk" FOREIGN KEY ("version_preview_show_id") REFERENCES "public"."productions"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "pages" ADD CONSTRAINT "pages_preview_fellowship_id_fellowships_id_fk" FOREIGN KEY ("preview_fellowship_id") REFERENCES "public"."fellowships"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_preview_fellowship_id_fellowships_id_fk" FOREIGN KEY ("version_preview_fellowship_id") REFERENCES "public"."fellowships"("id") ON DELETE set null ON UPDATE no action;
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  CREATE INDEX IF NOT EXISTS "pages_preview_section_idx" ON "pages" USING btree ("preview_section_id");
  CREATE INDEX IF NOT EXISTS "_pages_v_version_version_preview_section_idx" ON "_pages_v" USING btree ("version_preview_section_id");
  CREATE INDEX IF NOT EXISTS "pages_preview_topic_idx" ON "pages" USING btree ("preview_topic_id");
  CREATE INDEX IF NOT EXISTS "_pages_v_version_version_preview_topic_idx" ON "_pages_v" USING btree ("version_preview_topic_id");
  CREATE INDEX IF NOT EXISTS "pages_preview_person_idx" ON "pages" USING btree ("preview_person_id");
  CREATE INDEX IF NOT EXISTS "_pages_v_version_version_preview_person_idx" ON "_pages_v" USING btree ("version_preview_person_id");
  CREATE INDEX IF NOT EXISTS "pages_preview_show_idx" ON "pages" USING btree ("preview_show_id");
  CREATE INDEX IF NOT EXISTS "_pages_v_version_version_preview_show_idx" ON "_pages_v" USING btree ("version_preview_show_id");
  CREATE INDEX IF NOT EXISTS "pages_preview_fellowship_idx" ON "pages" USING btree ("preview_fellowship_id");
  CREATE INDEX IF NOT EXISTS "_pages_v_version_version_preview_fellowship_idx" ON "_pages_v" USING btree ("version_preview_fellowship_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX IF EXISTS "pages_preview_section_idx";
  DROP INDEX IF EXISTS "_pages_v_version_version_preview_section_idx";
  ALTER TABLE "pages" DROP CONSTRAINT IF EXISTS "pages_preview_section_id_sections_id_fk";
  ALTER TABLE "_pages_v" DROP CONSTRAINT IF EXISTS "_pages_v_version_preview_section_id_sections_id_fk";
  ALTER TABLE "pages" DROP COLUMN IF EXISTS "preview_section_id";
  ALTER TABLE "_pages_v" DROP COLUMN IF EXISTS "version_preview_section_id";
  DROP INDEX IF EXISTS "pages_preview_topic_idx";
  DROP INDEX IF EXISTS "_pages_v_version_version_preview_topic_idx";
  ALTER TABLE "pages" DROP CONSTRAINT IF EXISTS "pages_preview_topic_id_categories_id_fk";
  ALTER TABLE "_pages_v" DROP CONSTRAINT IF EXISTS "_pages_v_version_preview_topic_id_categories_id_fk";
  ALTER TABLE "pages" DROP COLUMN IF EXISTS "preview_topic_id";
  ALTER TABLE "_pages_v" DROP COLUMN IF EXISTS "version_preview_topic_id";
  DROP INDEX IF EXISTS "pages_preview_person_idx";
  DROP INDEX IF EXISTS "_pages_v_version_version_preview_person_idx";
  ALTER TABLE "pages" DROP CONSTRAINT IF EXISTS "pages_preview_person_id_contributors_id_fk";
  ALTER TABLE "_pages_v" DROP CONSTRAINT IF EXISTS "_pages_v_version_preview_person_id_contributors_id_fk";
  ALTER TABLE "pages" DROP COLUMN IF EXISTS "preview_person_id";
  ALTER TABLE "_pages_v" DROP COLUMN IF EXISTS "version_preview_person_id";
  DROP INDEX IF EXISTS "pages_preview_show_idx";
  DROP INDEX IF EXISTS "_pages_v_version_version_preview_show_idx";
  ALTER TABLE "pages" DROP CONSTRAINT IF EXISTS "pages_preview_show_id_productions_id_fk";
  ALTER TABLE "_pages_v" DROP CONSTRAINT IF EXISTS "_pages_v_version_preview_show_id_productions_id_fk";
  ALTER TABLE "pages" DROP COLUMN IF EXISTS "preview_show_id";
  ALTER TABLE "_pages_v" DROP COLUMN IF EXISTS "version_preview_show_id";
  DROP INDEX IF EXISTS "pages_preview_fellowship_idx";
  DROP INDEX IF EXISTS "_pages_v_version_version_preview_fellowship_idx";
  ALTER TABLE "pages" DROP CONSTRAINT IF EXISTS "pages_preview_fellowship_id_fellowships_id_fk";
  ALTER TABLE "_pages_v" DROP CONSTRAINT IF EXISTS "_pages_v_version_preview_fellowship_id_fellowships_id_fk";
  ALTER TABLE "pages" DROP COLUMN IF EXISTS "preview_fellowship_id";
  ALTER TABLE "_pages_v" DROP COLUMN IF EXISTS "version_preview_fellowship_id";`)
}
