import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * The trash columns of the community calendar's events (`events.deleted_at`, `_events_v.version_deleted_at`; 2026-12-10, events
 * became publish-or-delete and a deleted event goes to the trash). Written to sort EARLY, before the first migration that writes
 * pages through the Local API (`20261119_050400_sponsor_pages`), for the reason `home_page_flag_columns` gives: saving a page
 * checks that its address is free in every collection with addresses, events included, and with `trash` on that check asks for
 * `events.deleted_at`, so a database built from the migrations alone fails without it. `IF NOT EXISTS` throughout, so a database
 * that already has them is left alone. The rest of the change is the ordinary-named `20261210_*_events_publish_or_delete`.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_events_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;
  CREATE INDEX IF NOT EXISTS "events_deleted_at_idx" ON "events" USING btree ("deleted_at");
  CREATE INDEX IF NOT EXISTS "_events_v_version_version_deleted_at_idx" ON "_events_v" USING btree ("version_deleted_at");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  DROP INDEX IF EXISTS "events_deleted_at_idx";
  DROP INDEX IF EXISTS "_events_v_version_version_deleted_at_idx";
  ALTER TABLE "events" DROP COLUMN IF EXISTS "deleted_at";
  ALTER TABLE "_events_v" DROP COLUMN IF EXISTS "version_deleted_at";`)
}
