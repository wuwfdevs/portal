import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

// Pages that are not content, by day (`analytics_page_days`, `src/db/analyticsDays.ts`; `ANALYTICS.md`, "Pages"): the home page, the hubs and the
// other page records, the section, topic and person lists, calendar events and the lists with no record. Their own table, so no editorial figure
// counts a page. Days rolled up before this have no page rows until the backfill redoes them.

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "analytics_page_days" (
  	"id" bigserial PRIMARY KEY NOT NULL,
  	"day" date NOT NULL,
  	"environment" text NOT NULL,
  	"page_kind" text NOT NULL,
  	"page_id" text NOT NULL,
  	"dimension" text NOT NULL,
  	"value" text NOT NULL,
  	"views" integer DEFAULT 0 NOT NULL,
  	"uniques" integer DEFAULT 0 NOT NULL,
  	"quality_views" integer DEFAULT 0 NOT NULL,
  	"attention_views" integer DEFAULT 0 NOT NULL,
  	"read_seconds" bigint DEFAULT 0 NOT NULL,
  	"scroll_pct_sum" bigint DEFAULT 0 NOT NULL,
  	"support_sessions" integer DEFAULT 0 NOT NULL,
  	"appeals_seen" integer DEFAULT 0 NOT NULL,
  	"appeals_clicked" integer DEFAULT 0 NOT NULL,
  	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
  	CONSTRAINT "analytics_page_days_key" UNIQUE("day","environment","page_kind","page_id","dimension","value")
  );
  
  CREATE INDEX "analytics_page_days_day_idx" ON "analytics_page_days" USING btree ("environment","day","dimension");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP TABLE "analytics_page_days" CASCADE;`)
}
