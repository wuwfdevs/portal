import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * The sections after a section's or topic's list (`pages.sections_below`, `_pages_v.version_sections_below`; board 29f, "Below the list"). One jsonb column each, as every blocks
 * field is (`blocksAsJSON`). Written to sort EARLY, beside `20261119_031426_page_template_columns`, for the reason `20261119_031423_show_home_page_columns` gives, and
 * `IF NOT EXISTS` throughout. `20261209_*_templates_to_boards` carries the schema snapshot and moves the templates to the boards.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "pages" ADD COLUMN IF NOT EXISTS "sections_below" jsonb;
  ALTER TABLE "_pages_v" ADD COLUMN IF NOT EXISTS "version_sections_below" jsonb;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "pages" DROP COLUMN IF EXISTS "sections_below";
  ALTER TABLE "_pages_v" DROP COLUMN IF EXISTS "version_sections_below";`)
}
