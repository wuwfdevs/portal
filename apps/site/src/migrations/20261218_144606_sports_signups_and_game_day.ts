import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_sports_signups_kind" AS ENUM('newsletter', 'reminder', 'alerts');
  CREATE TABLE "sports_signups" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"email" varchar NOT NULL,
  	"kind" "enum_sports_signups_kind" NOT NULL,
  	"team_id" integer,
  	"game_id" integer,
  	"token" varchar NOT NULL,
  	"confirmed_at" timestamp(3) with time zone,
  	"unsubscribed_at" timestamp(3) with time zone,
  	"last_sent_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "games" ADD COLUMN "game_day_doors" varchar;
  ALTER TABLE "games" ADD COLUMN "game_day_parking" varchar;
  ALTER TABLE "games" ADD COLUMN "game_day_students" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN IF NOT EXISTS "sports_signups_id" integer;
  ALTER TABLE "sports_signups" ADD CONSTRAINT "sports_signups_team_id_teams_id_fk" FOREIGN KEY ("team_id") REFERENCES "public"."teams"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "sports_signups" ADD CONSTRAINT "sports_signups_game_id_games_id_fk" FOREIGN KEY ("game_id") REFERENCES "public"."games"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "sports_signups_email_idx" ON "sports_signups" USING btree ("email");
  CREATE INDEX "sports_signups_kind_idx" ON "sports_signups" USING btree ("kind");
  CREATE INDEX "sports_signups_team_idx" ON "sports_signups" USING btree ("team_id");
  CREATE INDEX "sports_signups_game_idx" ON "sports_signups" USING btree ("game_id");
  CREATE UNIQUE INDEX "sports_signups_token_idx" ON "sports_signups" USING btree ("token");
  CREATE INDEX "sports_signups_updated_at_idx" ON "sports_signups" USING btree ("updated_at");
  CREATE INDEX "sports_signups_created_at_idx" ON "sports_signups" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_sports_signups_fk" FOREIGN KEY ("sports_signups_id") REFERENCES "public"."sports_signups"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_sports_signups_id_idx" ON "payload_locked_documents_rels" USING btree ("sports_signups_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "sports_signups" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "sports_signups" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_sports_signups_fk";
  
  DROP INDEX "payload_locked_documents_rels_sports_signups_id_idx";
  ALTER TABLE "games" DROP COLUMN "game_day_doors";
  ALTER TABLE "games" DROP COLUMN "game_day_parking";
  ALTER TABLE "games" DROP COLUMN "game_day_students";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "sports_signups_id";
  DROP TYPE "public"."enum_sports_signups_kind";`)
}
