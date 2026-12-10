import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Community calendar events become publish-or-delete (2026-12-10, owner): a submission arrives as a draft, a publisher publishes
 * it or deletes it, and there is no review status and no internal note. Who first published an event, and when, is kept as
 * `published_by_id` / `published_at` (for every event, not only submissions).
 *
 * Hand-edited from the generated statements so no record is lost:
 *  - a submission that was approved keeps who approved it and when, as who published it;
 *  - a submission that was rejected and never published goes to the trash (`deleted_at`, added by the early
 *    `20261119_031424_events_trash_columns`), where a publisher can still restore it or delete it for good;
 *  - "needs information" and "pending" submissions stay drafts, which is what they were.
 * `down` puts the four columns back and rebuilds the statuses from what is left (approved, pending, rejected); the internal
 * notes cannot come back.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "events" ADD COLUMN "published_by_id" integer;
  ALTER TABLE "events" ADD COLUMN "published_at" timestamp(3) with time zone;
  ALTER TABLE "_events_v" ADD COLUMN "version_published_by_id" integer;
  ALTER TABLE "_events_v" ADD COLUMN "version_published_at" timestamp(3) with time zone;
  ALTER TABLE "events" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp(3) with time zone;
  ALTER TABLE "_events_v" ADD COLUMN IF NOT EXISTS "version_deleted_at" timestamp(3) with time zone;

  UPDATE "events" SET "published_by_id" = "review_reviewed_by_id", "published_at" = "review_reviewed_at" WHERE "review_status" = 'approved';
  UPDATE "_events_v" SET "version_published_by_id" = "version_review_reviewed_by_id", "version_published_at" = "version_review_reviewed_at" WHERE "version_review_status" = 'approved';
  UPDATE "events" SET "deleted_at" = now() WHERE "review_status" = 'rejected' AND "_status" IS DISTINCT FROM 'published' AND "deleted_at" IS NULL;
  UPDATE "_events_v" v SET "version_deleted_at" = e."deleted_at" FROM "events" e WHERE v."parent_id" = e."id" AND v."latest" = true AND e."deleted_at" IS NOT NULL AND v."version_deleted_at" IS NULL;

  ALTER TABLE "events" DROP CONSTRAINT "events_review_reviewed_by_id_users_id_fk";
  ALTER TABLE "_events_v" DROP CONSTRAINT "_events_v_version_review_reviewed_by_id_users_id_fk";
  DROP INDEX "events_review_review_status_idx";
  DROP INDEX "events_review_review_reviewed_by_idx";
  DROP INDEX "_events_v_version_review_version_review_status_idx";
  DROP INDEX "_events_v_version_review_version_review_reviewed_by_idx";
  ALTER TABLE "events" ADD CONSTRAINT "events_published_by_id_users_id_fk" FOREIGN KEY ("published_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_published_by_id_users_id_fk" FOREIGN KEY ("version_published_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "events_published_by_idx" ON "events" USING btree ("published_by_id");
  CREATE INDEX IF NOT EXISTS "events_deleted_at_idx" ON "events" USING btree ("deleted_at");
  CREATE INDEX "_events_v_version_version_published_by_idx" ON "_events_v" USING btree ("version_published_by_id");
  CREATE INDEX IF NOT EXISTS "_events_v_version_version_deleted_at_idx" ON "_events_v" USING btree ("version_deleted_at");
  ALTER TABLE "events" DROP COLUMN "review_status";
  ALTER TABLE "events" DROP COLUMN "review_note";
  ALTER TABLE "events" DROP COLUMN "review_reviewed_by_id";
  ALTER TABLE "events" DROP COLUMN "review_reviewed_at";
  ALTER TABLE "_events_v" DROP COLUMN "version_review_status";
  ALTER TABLE "_events_v" DROP COLUMN "version_review_note";
  ALTER TABLE "_events_v" DROP COLUMN "version_review_reviewed_by_id";
  ALTER TABLE "_events_v" DROP COLUMN "version_review_reviewed_at";
  DROP TYPE "public"."enum_events_review_status";
  DROP TYPE "public"."enum__events_v_version_review_status";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  CREATE TYPE "public"."enum_events_review_status" AS ENUM('pending', 'needs-info', 'rejected', 'approved');
  CREATE TYPE "public"."enum__events_v_version_review_status" AS ENUM('pending', 'needs-info', 'rejected', 'approved');
  ALTER TABLE "events" ADD COLUMN "review_status" "enum_events_review_status";
  ALTER TABLE "events" ADD COLUMN "review_note" varchar;
  ALTER TABLE "events" ADD COLUMN "review_reviewed_by_id" integer;
  ALTER TABLE "events" ADD COLUMN "review_reviewed_at" timestamp(3) with time zone;
  ALTER TABLE "_events_v" ADD COLUMN "version_review_status" "enum__events_v_version_review_status";
  ALTER TABLE "_events_v" ADD COLUMN "version_review_note" varchar;
  ALTER TABLE "_events_v" ADD COLUMN "version_review_reviewed_by_id" integer;
  ALTER TABLE "_events_v" ADD COLUMN "version_review_reviewed_at" timestamp(3) with time zone;

  UPDATE "events" SET "review_status" = CASE
      WHEN "deleted_at" IS NOT NULL THEN 'rejected'::"enum_events_review_status"
      WHEN "_status" = 'published' THEN 'approved'::"enum_events_review_status"
      ELSE 'pending'::"enum_events_review_status" END,
    "review_reviewed_by_id" = "published_by_id", "review_reviewed_at" = "published_at"
    WHERE "submitter_email" IS NOT NULL AND "submitter_email" <> '';
  UPDATE "_events_v" SET "version_review_status" = CASE
      WHEN "version_deleted_at" IS NOT NULL THEN 'rejected'::"enum__events_v_version_review_status"
      WHEN "version__status" = 'published' THEN 'approved'::"enum__events_v_version_review_status"
      ELSE 'pending'::"enum__events_v_version_review_status" END,
    "version_review_reviewed_by_id" = "version_published_by_id", "version_review_reviewed_at" = "version_published_at"
    WHERE "version_submitter_email" IS NOT NULL AND "version_submitter_email" <> '';
  UPDATE "events" SET "deleted_at" = NULL WHERE "review_status" = 'rejected';
  UPDATE "_events_v" SET "version_deleted_at" = NULL WHERE "version_review_status" = 'rejected';

  ALTER TABLE "events" DROP CONSTRAINT "events_published_by_id_users_id_fk";
  ALTER TABLE "_events_v" DROP CONSTRAINT "_events_v_version_published_by_id_users_id_fk";
  DROP INDEX "events_published_by_idx";
  DROP INDEX "_events_v_version_version_published_by_idx";
  ALTER TABLE "events" ADD CONSTRAINT "events_review_reviewed_by_id_users_id_fk" FOREIGN KEY ("review_reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_events_v" ADD CONSTRAINT "_events_v_version_review_reviewed_by_id_users_id_fk" FOREIGN KEY ("version_review_reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "events_review_review_status_idx" ON "events" USING btree ("review_status");
  CREATE INDEX "events_review_review_reviewed_by_idx" ON "events" USING btree ("review_reviewed_by_id");
  CREATE INDEX "_events_v_version_review_version_review_status_idx" ON "_events_v" USING btree ("version_review_status");
  CREATE INDEX "_events_v_version_review_version_review_reviewed_by_idx" ON "_events_v" USING btree ("version_review_reviewed_by_id");
  ALTER TABLE "events" DROP COLUMN "published_by_id";
  ALTER TABLE "events" DROP COLUMN "published_at";
  ALTER TABLE "_events_v" DROP COLUMN "version_published_by_id";
  ALTER TABLE "_events_v" DROP COLUMN "version_published_at";`)
}
