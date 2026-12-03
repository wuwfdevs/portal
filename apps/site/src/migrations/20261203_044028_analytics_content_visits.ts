import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Each piece of content's day by how its visits arrived, where from, on what and how often (`analytics_content_visit_days`), and recirculation
// per piece of content (`src/db/analyticsDays.ts`, `ANALYTICS.md`, "Rollup"). Days rolled up before this have neither until the backfill redoes them.

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "analytics_content_visit_days" (
  	"id" bigserial PRIMARY KEY NOT NULL,
  	"day" date NOT NULL,
  	"environment" text NOT NULL,
  	"content_type" text NOT NULL,
  	"content_id" integer NOT NULL,
  	"dimension" text NOT NULL,
  	"value" text NOT NULL,
  	"views" integer DEFAULT 0 NOT NULL,
  	"quality_views" integer DEFAULT 0 NOT NULL,
  	"uniques" integer DEFAULT 0 NOT NULL,
  	"read_seconds" bigint DEFAULT 0 NOT NULL,
  	"listen_seconds" bigint DEFAULT 0 NOT NULL,
  	"watch_seconds" bigint DEFAULT 0 NOT NULL,
  	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "analytics_content_visit_days_key" UNIQUE("day","environment","content_type","content_id","dimension","value")
  );
  
  ALTER TABLE "analytics_content_days" ADD COLUMN "session_views" integer DEFAULT 0 NOT NULL;
  ALTER TABLE "analytics_content_days" ADD COLUMN "recirculated" integer DEFAULT 0 NOT NULL;
  CREATE INDEX "analytics_content_visit_days_day_idx" ON "analytics_content_visit_days" USING btree ("environment","day","dimension");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "analytics_content_visit_days" CASCADE;
  ALTER TABLE "analytics_content_days" DROP COLUMN "session_views";
  ALTER TABLE "analytics_content_days" DROP COLUMN "recirculated";`)
}
