import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * A show's podcast feed settings (`productions.podcast_feed_*`: Apple category, explicit, episodic or serial; `lib/shows/feed.ts`). Written to sort
 * EARLY, after `unearthing_explore_columns`, for the reason the home page flag's migration gives: a migration that writes productions through the Local
 * API reads and writes them through the config as it is when it runs, so a database built from the migrations alone fails on a column the config has
 * and the table lacks. Idempotent, so a database that already has them (Payload's push in development) is left alone. The schema snapshot is in
 * `20261208_222848_production_podcast_feed`, which changes nothing else.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  DO $$ BEGIN
    CREATE TYPE "public"."enum_productions_podcast_feed_category" AS ENUM('Arts', 'Arts › Books', 'Arts › Design', 'Arts › Fashion & Beauty', 'Arts › Food', 'Arts › Performing Arts', 'Arts › Visual Arts', 'Business', 'Business › Careers', 'Business › Entrepreneurship', 'Business › Investing', 'Business › Management', 'Business › Marketing', 'Business › Non-Profit', 'Comedy', 'Comedy › Comedy Interviews', 'Comedy › Improv', 'Comedy › Stand-Up', 'Education', 'Education › Courses', 'Education › How To', 'Education › Language Learning', 'Education › Self-Improvement', 'Fiction', 'Fiction › Comedy Fiction', 'Fiction › Drama', 'Fiction › Science Fiction', 'Government', 'History', 'Health & Fitness', 'Health & Fitness › Alternative Health', 'Health & Fitness › Fitness', 'Health & Fitness › Medicine', 'Health & Fitness › Mental Health', 'Health & Fitness › Nutrition', 'Health & Fitness › Sexuality', 'Kids & Family', 'Kids & Family › Education for Kids', 'Kids & Family › Parenting', 'Kids & Family › Pets & Animals', 'Kids & Family › Stories for Kids', 'Leisure', 'Leisure › Animation & Manga', 'Leisure › Automotive', 'Leisure › Aviation', 'Leisure › Crafts', 'Leisure › Games', 'Leisure › Hobbies', 'Leisure › Home & Garden', 'Leisure › Video Games', 'Music', 'Music › Music Commentary', 'Music › Music History', 'Music › Music Interviews', 'News', 'News › Business News', 'News › Daily News', 'News › Entertainment News', 'News › News Commentary', 'News › Politics', 'News › Sports News', 'News › Tech News', 'Religion & Spirituality', 'Religion & Spirituality › Buddhism', 'Religion & Spirituality › Christianity', 'Religion & Spirituality › Hinduism', 'Religion & Spirituality › Islam', 'Religion & Spirituality › Judaism', 'Religion & Spirituality › Religion', 'Religion & Spirituality › Spirituality', 'Science', 'Science › Astronomy', 'Science › Chemistry', 'Science › Earth Sciences', 'Science › Life Sciences', 'Science › Mathematics', 'Science › Natural Sciences', 'Science › Nature', 'Science › Physics', 'Science › Social Sciences', 'Society & Culture', 'Society & Culture › Documentary', 'Society & Culture › Personal Journals', 'Society & Culture › Philosophy', 'Society & Culture › Places & Travel', 'Society & Culture › Relationships', 'Sports', 'Sports › Baseball', 'Sports › Basketball', 'Sports › Cricket', 'Sports › Fantasy Sports', 'Sports › Football', 'Sports › Golf', 'Sports › Hockey', 'Sports › Rugby', 'Sports › Running', 'Sports › Soccer', 'Sports › Swimming', 'Sports › Tennis', 'Sports › Volleyball', 'Sports › Wilderness', 'Sports › Wrestling', 'Technology', 'True Crime', 'TV & Film', 'TV & Film › After Shows', 'TV & Film › Film History', 'TV & Film › Film Interviews', 'TV & Film › Film Reviews', 'TV & Film › TV Reviews');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  DO $$ BEGIN
    CREATE TYPE "public"."enum_productions_podcast_feed_type" AS ENUM('episodic', 'serial');
  EXCEPTION WHEN duplicate_object THEN NULL; END $$;
  ALTER TABLE "productions" ADD COLUMN IF NOT EXISTS "podcast_feed_category" "enum_productions_podcast_feed_category";
  ALTER TABLE "productions" ADD COLUMN IF NOT EXISTS "podcast_feed_explicit" boolean DEFAULT false;
  ALTER TABLE "productions" ADD COLUMN IF NOT EXISTS "podcast_feed_type" "enum_productions_podcast_feed_type" DEFAULT 'episodic';`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "productions" DROP COLUMN IF EXISTS "podcast_feed_category";
  ALTER TABLE "productions" DROP COLUMN IF EXISTS "podcast_feed_explicit";
  ALTER TABLE "productions" DROP COLUMN IF EXISTS "podcast_feed_type";
  DROP TYPE IF EXISTS "public"."enum_productions_podcast_feed_category";
  DROP TYPE IF EXISTS "public"."enum_productions_podcast_feed_type";`)
}
