import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// A network source's collection id becomes text: NPR's own collections are numbers, but one a station or a statewide partnership makes is a
// CDS document id such as `wusf-florida-news` (`lib/network/poll.ts`, `isCollectionId`). Existing numbers keep their digits.

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "network_sources" ALTER COLUMN "collection_id" SET DATA TYPE varchar USING "collection_id"::text;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  // A collection id that is not a number cannot go back: refuse rather than lose it.
  await db.execute(sql`
   DO $$ BEGIN
     IF EXISTS (SELECT 1 FROM "network_sources" WHERE "collection_id" IS NOT NULL AND "collection_id" !~ '^[0-9]+$') THEN
       RAISE EXCEPTION 'A network source follows a collection whose id is not a number; change or remove it before going back.';
     END IF;
   END $$;
   ALTER TABLE "network_sources" ALTER COLUMN "collection_id" SET DATA TYPE numeric USING "collection_id"::numeric;`)
}
