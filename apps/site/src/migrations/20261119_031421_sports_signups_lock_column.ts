import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * The lock-table column for the sports signups collection (`payload_locked_documents_rels.sports_signups_id`), written to sort EARLY on purpose.
 * Every Local API write goes through Payload's document-lock check, which selects one column per collection in the config, so a migration that updates a document
 * (`sponsor_pages_polish` and others) fails on a database built from the migrations alone if that table lacks a column the config has. The table, its foreign key and its
 * index are in `20261218_144606_sports_signups_and_game_day`, after the table exists. `IF NOT EXISTS` makes this a no-op where the column is already there (staging).
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "sports_signups_id" integer;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "sports_signups_id";`)
}
