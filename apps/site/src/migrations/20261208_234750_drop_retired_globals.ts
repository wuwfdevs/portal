import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * Phase 7 of PAGE-BLOCKS.md (2026-12-08): drops what the move to page records left behind. The old page globals (Home page, Giving pages,
 * Sponsorship, and the Unearthing, RadioLive and Voyager hubs) and their tables; Listen live's "other ways to listen" rows (the schedule page's
 * sections hold them); and the Payload starter's page parts (the `blocks` template, its hero and its layout; no page used them). The data
 * migrations that wrote pages from those globals now read them with SQL or use the starting wording, so a database built from the history
 * still gets the same pages (checked by comparing every page and every kept global before and after, on a fresh database).
 *
 * `down` is drizzle's: it makes the tables and columns again, empty. The words they held are in the page records.
 */

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "pages_hero_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "pages_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_version_hero_links" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_pages_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "listen_live_other_ways" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "homepage_news_modules" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "homepage" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "homepage_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_levels_benefits" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_levels_gift_benefits" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_levels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_message_tiers" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_give_hero_assurances" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_give_card_monthly_amounts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_give_card_once_amounts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_give_card_any_benefits" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_give_where_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_give_monthly_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_give_more_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_give_after_steps" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_give_fellowships_commitments" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_give_faq_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_ways_groups" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_ways_panels_steps" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_ways_panels_notes" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_ways_panels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_ways_details_rows" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_legacy_routes_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_legacy_steps_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_legacy_faq_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_thanks_next" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page_thanks_while_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "support_page" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "unearthing_hub" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "voyager_hub_staff" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "voyager_hub" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "voyager_hub_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "radiolive_hub_visit_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "radiolive_hub" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_interests" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_budgets" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_hub_hero_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_hub_not_an_ad_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_hub_goals_items_lines" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_hub_goals_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_hub_places_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_hub_why_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_hub_who_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_hub_testimonials_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_hub_faq_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_on_air_buy_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_on_air_rates_dayparts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_on_air_rates_credit_counts" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_on_air_programs_names" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_on_air_packages_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_on_air_pay_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_digital_website_placements" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_digital_app_placements" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_digital_newsletter_placements" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_digital_rules_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_events_show_up_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_events_every_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_programs_levels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_programs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_audience_wuwf_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_audience_small_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_audience_small_skeptical" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_audience_halo_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_audience_halo_comparison" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_audience_national_stats" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_audience_national_glance" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_audience_sectors_items_local" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_audience_sectors_items_national" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_audience_sectors_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_guidelines_includes_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_guidelines_leaves_out_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_guidelines_side_pairs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship_guidelines_rules_items" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "sponsorship" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "pages_hero_links" CASCADE;
  DROP TABLE "pages_rels" CASCADE;
  DROP TABLE "_pages_v_version_hero_links" CASCADE;
  DROP TABLE "_pages_v_rels" CASCADE;
  DROP TABLE "listen_live_other_ways" CASCADE;
  DROP TABLE "homepage_news_modules" CASCADE;
  DROP TABLE "homepage" CASCADE;
  DROP TABLE "homepage_rels" CASCADE;
  DROP TABLE "support_page_levels_benefits" CASCADE;
  DROP TABLE "support_page_levels_gift_benefits" CASCADE;
  DROP TABLE "support_page_levels" CASCADE;
  DROP TABLE "support_page_message_tiers" CASCADE;
  DROP TABLE "support_page_give_hero_assurances" CASCADE;
  DROP TABLE "support_page_give_card_monthly_amounts" CASCADE;
  DROP TABLE "support_page_give_card_once_amounts" CASCADE;
  DROP TABLE "support_page_give_card_any_benefits" CASCADE;
  DROP TABLE "support_page_give_where_items" CASCADE;
  DROP TABLE "support_page_give_monthly_items" CASCADE;
  DROP TABLE "support_page_give_more_items" CASCADE;
  DROP TABLE "support_page_give_after_steps" CASCADE;
  DROP TABLE "support_page_give_fellowships_commitments" CASCADE;
  DROP TABLE "support_page_give_faq_items" CASCADE;
  DROP TABLE "support_page_ways_groups" CASCADE;
  DROP TABLE "support_page_ways_panels_steps" CASCADE;
  DROP TABLE "support_page_ways_panels_notes" CASCADE;
  DROP TABLE "support_page_ways_panels" CASCADE;
  DROP TABLE "support_page_ways_details_rows" CASCADE;
  DROP TABLE "support_page_legacy_routes_items" CASCADE;
  DROP TABLE "support_page_legacy_steps_items" CASCADE;
  DROP TABLE "support_page_legacy_faq_items" CASCADE;
  DROP TABLE "support_page_thanks_next" CASCADE;
  DROP TABLE "support_page_thanks_while_items" CASCADE;
  DROP TABLE "support_page" CASCADE;
  DROP TABLE "unearthing_hub" CASCADE;
  DROP TABLE "voyager_hub_staff" CASCADE;
  DROP TABLE "voyager_hub" CASCADE;
  DROP TABLE "voyager_hub_rels" CASCADE;
  DROP TABLE "radiolive_hub_visit_items" CASCADE;
  DROP TABLE "radiolive_hub" CASCADE;
  DROP TABLE "sponsorship_interests" CASCADE;
  DROP TABLE "sponsorship_budgets" CASCADE;
  DROP TABLE "sponsorship_hub_hero_stats" CASCADE;
  DROP TABLE "sponsorship_hub_not_an_ad_items" CASCADE;
  DROP TABLE "sponsorship_hub_goals_items_lines" CASCADE;
  DROP TABLE "sponsorship_hub_goals_items" CASCADE;
  DROP TABLE "sponsorship_hub_places_items" CASCADE;
  DROP TABLE "sponsorship_hub_why_stats" CASCADE;
  DROP TABLE "sponsorship_hub_who_stats" CASCADE;
  DROP TABLE "sponsorship_hub_testimonials_items" CASCADE;
  DROP TABLE "sponsorship_hub_faq_items" CASCADE;
  DROP TABLE "sponsorship_on_air_buy_items" CASCADE;
  DROP TABLE "sponsorship_on_air_rates_dayparts" CASCADE;
  DROP TABLE "sponsorship_on_air_rates_credit_counts" CASCADE;
  DROP TABLE "sponsorship_on_air_programs_names" CASCADE;
  DROP TABLE "sponsorship_on_air_packages_items" CASCADE;
  DROP TABLE "sponsorship_on_air_pay_items" CASCADE;
  DROP TABLE "sponsorship_digital_website_placements" CASCADE;
  DROP TABLE "sponsorship_digital_app_placements" CASCADE;
  DROP TABLE "sponsorship_digital_newsletter_placements" CASCADE;
  DROP TABLE "sponsorship_digital_rules_items" CASCADE;
  DROP TABLE "sponsorship_events_show_up_stats" CASCADE;
  DROP TABLE "sponsorship_events_every_items" CASCADE;
  DROP TABLE "sponsorship_programs_levels" CASCADE;
  DROP TABLE "sponsorship_programs" CASCADE;
  DROP TABLE "sponsorship_audience_wuwf_stats" CASCADE;
  DROP TABLE "sponsorship_audience_small_stats" CASCADE;
  DROP TABLE "sponsorship_audience_small_skeptical" CASCADE;
  DROP TABLE "sponsorship_audience_halo_stats" CASCADE;
  DROP TABLE "sponsorship_audience_halo_comparison" CASCADE;
  DROP TABLE "sponsorship_audience_national_stats" CASCADE;
  DROP TABLE "sponsorship_audience_national_glance" CASCADE;
  DROP TABLE "sponsorship_audience_sectors_items_local" CASCADE;
  DROP TABLE "sponsorship_audience_sectors_items_national" CASCADE;
  DROP TABLE "sponsorship_audience_sectors_items" CASCADE;
  DROP TABLE "sponsorship_guidelines_includes_items" CASCADE;
  DROP TABLE "sponsorship_guidelines_leaves_out_items" CASCADE;
  DROP TABLE "sponsorship_guidelines_side_pairs" CASCADE;
  DROP TABLE "sponsorship_guidelines_rules_items" CASCADE;
  DROP TABLE "sponsorship" CASCADE;
  ALTER TABLE "pages" DROP CONSTRAINT "pages_hero_media_id_media_id_fk";
  
  ALTER TABLE "_pages_v" DROP CONSTRAINT "_pages_v_version_hero_media_id_media_id_fk";
  
  ALTER TABLE "pages" ALTER COLUMN "template" SET DATA TYPE text;
  ALTER TABLE "pages" ALTER COLUMN "template" SET DEFAULT 'standard'::text;
  DROP TYPE "public"."enum_pages_template";
  CREATE TYPE "public"."enum_pages_template" AS ENUM('standard', 'sections');
  ALTER TABLE "pages" ALTER COLUMN "template" SET DEFAULT 'standard'::"public"."enum_pages_template";
  ALTER TABLE "pages" ALTER COLUMN "template" SET DATA TYPE "public"."enum_pages_template" USING "template"::"public"."enum_pages_template";
  ALTER TABLE "_pages_v" ALTER COLUMN "version_template" SET DATA TYPE text;
  ALTER TABLE "_pages_v" ALTER COLUMN "version_template" SET DEFAULT 'standard'::text;
  DROP TYPE "public"."enum__pages_v_version_template";
  CREATE TYPE "public"."enum__pages_v_version_template" AS ENUM('standard', 'sections');
  ALTER TABLE "_pages_v" ALTER COLUMN "version_template" SET DEFAULT 'standard'::"public"."enum__pages_v_version_template";
  ALTER TABLE "_pages_v" ALTER COLUMN "version_template" SET DATA TYPE "public"."enum__pages_v_version_template" USING "version_template"::"public"."enum__pages_v_version_template";
  DROP INDEX "pages_hero_hero_media_idx";
  DROP INDEX "_pages_v_version_hero_version_hero_media_idx";
  ALTER TABLE "pages" DROP COLUMN "hero_type";
  ALTER TABLE "pages" DROP COLUMN "hero_rich_text";
  ALTER TABLE "pages" DROP COLUMN "hero_media_id";
  ALTER TABLE "pages" DROP COLUMN "layout";
  ALTER TABLE "_pages_v" DROP COLUMN "version_hero_type";
  ALTER TABLE "_pages_v" DROP COLUMN "version_hero_rich_text";
  ALTER TABLE "_pages_v" DROP COLUMN "version_hero_media_id";
  ALTER TABLE "_pages_v" DROP COLUMN "version_layout";
  DROP TYPE "public"."enum_pages_hero_links_link_type";
  DROP TYPE "public"."enum_pages_hero_links_link_appearance";
  DROP TYPE "public"."enum_pages_hero_type";
  DROP TYPE "public"."enum__pages_v_version_hero_links_link_type";
  DROP TYPE "public"."enum__pages_v_version_hero_links_link_appearance";
  DROP TYPE "public"."enum__pages_v_version_hero_type";
  DROP TYPE "public"."enum_support_page_levels_emphasis";
  DROP TYPE "public"."enum_support_page_ways_groups_key";
  DROP TYPE "public"."enum_support_page_ways_panels_group";
  DROP TYPE "public"."enum_sponsorship_hub_places_items_page";
  DROP TYPE "public"."enum_sponsorship_on_air_buy_items_anchor";
  DROP TYPE "public"."enum_sponsorship_programs_kind";
  DROP TYPE "public"."enum_sponsorship_programs_status";`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_pages_hero_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum_pages_hero_links_link_appearance" AS ENUM('default', 'outline');
  CREATE TYPE "public"."enum_pages_hero_type" AS ENUM('none', 'highImpact', 'mediumImpact', 'lowImpact');
  CREATE TYPE "public"."enum__pages_v_version_hero_links_link_type" AS ENUM('reference', 'custom');
  CREATE TYPE "public"."enum__pages_v_version_hero_links_link_appearance" AS ENUM('default', 'outline');
  CREATE TYPE "public"."enum__pages_v_version_hero_type" AS ENUM('none', 'highImpact', 'mediumImpact', 'lowImpact');
  CREATE TYPE "public"."enum_support_page_levels_emphasis" AS ENUM('standard', 'featured', 'leadership');
  CREATE TYPE "public"."enum_support_page_ways_groups_key" AS ENUM('vehicles', 'assets', 'work', 'gift', 'will');
  CREATE TYPE "public"."enum_support_page_ways_panels_group" AS ENUM('vehicles', 'assets', 'work', 'gift', 'will');
  CREATE TYPE "public"."enum_sponsorship_hub_places_items_page" AS ENUM('onAir', 'digital', 'events');
  CREATE TYPE "public"."enum_sponsorship_on_air_buy_items_anchor" AS ENUM('rates', 'carpool', 'programs', 'packages');
  CREATE TYPE "public"."enum_sponsorship_programs_kind" AS ENUM('live-series', 'festival', 'community-program', 'other');
  CREATE TYPE "public"."enum_sponsorship_programs_status" AS ENUM('open', 'held', 'not-yet-open');
  ALTER TYPE "public"."enum_pages_template" ADD VALUE 'blocks' BEFORE 'sections';
  ALTER TYPE "public"."enum__pages_v_version_template" ADD VALUE 'blocks' BEFORE 'sections';
  CREATE TABLE "pages_hero_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"link_type" "enum_pages_hero_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_label" varchar,
  	"link_appearance" "enum_pages_hero_links_link_appearance" DEFAULT 'default'
  );
  
  CREATE TABLE "pages_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer,
  	"posts_id" integer
  );
  
  CREATE TABLE "_pages_v_version_hero_links" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" serial PRIMARY KEY NOT NULL,
  	"link_type" "enum__pages_v_version_hero_links_link_type" DEFAULT 'reference',
  	"link_new_tab" boolean,
  	"link_url" varchar,
  	"link_label" varchar,
  	"link_appearance" "enum__pages_v_version_hero_links_link_appearance" DEFAULT 'default',
  	"_uuid" varchar
  );
  
  CREATE TABLE "_pages_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"pages_id" integer,
  	"posts_id" integer
  );
  
  CREATE TABLE "listen_live_other_ways" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar NOT NULL,
  	"link_label" varchar,
  	"link_url" varchar
  );
  
  CREATE TABLE "homepage_news_modules" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar NOT NULL,
  	"section_id" integer NOT NULL,
  	"count" numeric DEFAULT 5,
  	"enabled" boolean DEFAULT true
  );
  
  CREATE TABLE "homepage" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"lead_id" integer,
  	"lead_kicker" varchar,
  	"fellowship_feature_enabled" boolean DEFAULT false,
  	"fellowship_feature_fellowship_id" integer,
  	"fellowship_feature_story_id" integer,
  	"video_row_enabled" boolean DEFAULT true,
  	"video_row_series_id" integer,
  	"video_row_count" numeric DEFAULT 6,
  	"podcasts_enabled" boolean DEFAULT true,
  	"podcasts_featured_show_id" integer,
  	"radio_live_enabled" boolean DEFAULT true,
  	"unearthing_enabled" boolean DEFAULT true,
  	"unearthing_episode_id" integer,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "homepage_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"posts_id" integer
  );
  
  CREATE TABLE "support_page_levels_benefits" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "support_page_levels_gift_benefits" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "support_page_levels" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"amount" varchar,
  	"minimum_monthly" numeric NOT NULL,
  	"description" varchar,
  	"emphasis" "enum_support_page_levels_emphasis" DEFAULT 'standard'
  );
  
  CREATE TABLE "support_page_message_tiers" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"yearly" numeric NOT NULL,
  	"count" numeric NOT NULL
  );
  
  CREATE TABLE "support_page_give_hero_assurances" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "support_page_give_card_monthly_amounts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"amount" numeric NOT NULL
  );
  
  CREATE TABLE "support_page_give_card_once_amounts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"amount" numeric NOT NULL
  );
  
  CREATE TABLE "support_page_give_card_any_benefits" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "support_page_give_where_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "support_page_give_monthly_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "support_page_give_more_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "support_page_give_after_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "support_page_give_fellowships_commitments" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "support_page_give_faq_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar NOT NULL,
  	"answer" varchar NOT NULL,
  	"link_label" varchar,
  	"link_href" varchar
  );
  
  CREATE TABLE "support_page_ways_groups" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"key" "enum_support_page_ways_groups_key" NOT NULL,
  	"label" varchar NOT NULL,
  	"best" varchar,
  	"effort" varchar
  );
  
  CREATE TABLE "support_page_ways_panels_steps" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "support_page_ways_panels_notes" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "support_page_ways_panels" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"group" "enum_support_page_ways_panels_group" NOT NULL,
  	"slug" varchar NOT NULL,
  	"tab_label" varchar,
  	"eyebrow" varchar,
  	"title" varchar,
  	"lead" varchar,
  	"button_label" varchar,
  	"button_href" varchar,
  	"secondary_label" varchar,
  	"secondary_href" varchar,
  	"show_details" boolean DEFAULT false
  );
  
  CREATE TABLE "support_page_ways_details_rows" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"value" varchar NOT NULL
  );
  
  CREATE TABLE "support_page_legacy_routes_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"tag" varchar,
  	"title" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "support_page_legacy_steps_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "support_page_legacy_faq_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar NOT NULL,
  	"answer" varchar NOT NULL,
  	"link_label" varchar,
  	"link_href" varchar
  );
  
  CREATE TABLE "support_page_thanks_next" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"lead" varchar NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "support_page_thanks_while_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar,
  	"href" varchar
  );
  
  CREATE TABLE "support_page" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"phone" varchar,
  	"email" varchar,
  	"mailing_address" varchar,
  	"service_line" varchar,
  	"nav_title" varchar,
  	"nav_give" varchar,
  	"nav_legacy" varchar,
  	"nav_ways" varchar,
  	"donation_form_monthly_address" varchar,
  	"donation_form_once_address" varchar,
  	"donation_form_address" varchar,
  	"donation_form_prefill" boolean DEFAULT false,
  	"donation_form_amount_param" varchar,
  	"donation_form_frequency_param" varchar,
  	"donation_form_monthly_value" varchar,
  	"donation_form_once_value" varchar,
  	"donation_form_not_set_up" varchar,
  	"members_listening_level" varchar,
  	"give_hero_eyebrow" varchar,
  	"give_hero_title" varchar,
  	"give_hero_body" varchar,
  	"give_card_monthly_label" varchar,
  	"give_card_monthly_sub" varchar,
  	"give_card_once_label" varchar,
  	"give_card_once_sub" varchar,
  	"give_card_monthly_default" numeric,
  	"give_card_once_default" numeric,
  	"give_card_other_label" varchar,
  	"give_card_title_monthly" varchar,
  	"give_card_title_once" varchar,
  	"give_card_message_one" varchar,
  	"give_card_message_many" varchar,
  	"give_card_any_title" varchar,
  	"give_card_cta_monthly" varchar,
  	"give_card_cta_once" varchar,
  	"give_card_cta_other" varchar,
  	"give_card_note_with_prefill" varchar,
  	"give_card_note_without_prefill" varchar,
  	"give_where_show" boolean DEFAULT true,
  	"give_where_eyebrow" varchar,
  	"give_where_title" varchar,
  	"give_where_closing_lead" varchar,
  	"give_where_closing" varchar,
  	"give_monthly_show" boolean DEFAULT true,
  	"give_monthly_eyebrow" varchar,
  	"give_monthly_title" varchar,
  	"give_levels_show" boolean DEFAULT true,
  	"give_levels_eyebrow" varchar,
  	"give_levels_title" varchar,
  	"give_levels_body" varchar,
  	"give_levels_button_label" varchar,
  	"give_levels_footnote" varchar,
  	"give_levels_footnote_link_label" varchar,
  	"give_levels_footnote_link_href" varchar,
  	"give_more_show" boolean DEFAULT true,
  	"give_more_eyebrow" varchar,
  	"give_more_title" varchar,
  	"give_after_show" boolean DEFAULT true,
  	"give_after_eyebrow" varchar,
  	"give_after_title" varchar,
  	"give_after_link_label" varchar,
  	"give_after_link_href" varchar,
  	"give_fellowships_show" boolean DEFAULT true,
  	"give_fellowships_eyebrow" varchar,
  	"give_fellowships_title" varchar,
  	"give_fellowships_body" varchar,
  	"give_fellowships_button_label" varchar,
  	"give_fellowships_button_href" varchar,
  	"give_businesses_show" boolean DEFAULT true,
  	"give_businesses_title" varchar,
  	"give_businesses_text" varchar,
  	"give_businesses_button_label" varchar,
  	"give_businesses_button_href" varchar,
  	"give_faq_show" boolean DEFAULT true,
  	"give_faq_title" varchar,
  	"ways_hero_eyebrow" varchar,
  	"ways_hero_title" varchar,
  	"ways_hero_body" varchar,
  	"ways_steps_title" varchar,
  	"ways_notes_title" varchar,
  	"ways_details_title" varchar,
  	"ways_details_copy_label" varchar,
  	"ways_details_copied_label" varchar,
  	"ways_details_note" varchar,
  	"ways_contact_title" varchar,
  	"ways_contact_text" varchar,
  	"ways_contact_call_label" varchar,
  	"ways_contact_email_label" varchar,
  	"legacy_hero_eyebrow" varchar,
  	"legacy_hero_title" varchar,
  	"legacy_hero_body" varchar,
  	"legacy_contact_card_title" varchar,
  	"legacy_contact_card_text" varchar,
  	"legacy_contact_card_note" varchar,
  	"legacy_contact_card_call_label" varchar,
  	"legacy_contact_card_email_label" varchar,
  	"legacy_routes_show" boolean DEFAULT true,
  	"legacy_routes_eyebrow" varchar,
  	"legacy_routes_title" varchar,
  	"legacy_sample_show" boolean DEFAULT true,
  	"legacy_sample_eyebrow" varchar,
  	"legacy_sample_title" varchar,
  	"legacy_sample_body" varchar,
  	"legacy_sample_quote" varchar,
  	"legacy_sample_quote_note" varchar,
  	"legacy_steps_show" boolean DEFAULT true,
  	"legacy_steps_eyebrow" varchar,
  	"legacy_steps_title" varchar,
  	"legacy_recognition_show" boolean DEFAULT true,
  	"legacy_recognition_eyebrow" varchar,
  	"legacy_recognition_text" varchar,
  	"legacy_faq_show" boolean DEFAULT true,
  	"legacy_faq_title" varchar,
  	"thanks_eyebrow" varchar,
  	"thanks_title" varchar,
  	"thanks_title_named" varchar,
  	"thanks_body" varchar,
  	"thanks_body_monthly" varchar,
  	"thanks_body_once" varchar,
  	"thanks_primary_label" varchar,
  	"thanks_primary_href" varchar,
  	"thanks_secondary_label" varchar,
  	"thanks_secondary_href" varchar,
  	"thanks_next_title" varchar,
  	"thanks_prompt_title" varchar,
  	"thanks_prompt_label" varchar,
  	"thanks_prompt_href" varchar,
  	"thanks_while_show" boolean DEFAULT true,
  	"thanks_while_eyebrow" varchar,
  	"thanks_while_title" varchar,
  	"thanks_help_line" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "unearthing_hub" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"production_id" integer,
  	"dateline" varchar,
  	"about" varchar,
  	"featured_id" integer,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "voyager_hub_staff" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"person_id" integer NOT NULL,
  	"role" varchar
  );
  
  CREATE TABLE "voyager_hub" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"identity_id" integer,
  	"tagline" varchar DEFAULT 'The student newspaper of the University of West Florida',
  	"featured_id" integer,
  	"podcast_id" integer,
  	"join_heading" varchar DEFAULT 'Write for The Voyager',
  	"join_text" varchar,
  	"join_href" varchar,
  	"footnote" varchar DEFAULT 'The Voyager is written and edited by UWF students, with faculty advising from the Department of Communication. It is published on the WUWF platform; student editors make its editorial decisions.',
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "voyager_hub_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"sections_id" integer
  );
  
  CREATE TABLE "radiolive_hub_visit_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "radiolive_hub" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"production_id" integer,
  	"tagline" varchar DEFAULT 'Songwriters live from downtown Pensacola, on the air on 88.1 FM',
  	"hero_photo_id" integer,
  	"host_kicker" varchar DEFAULT 'On the air since 1988',
  	"host_heading" varchar DEFAULT 'Hosted by Tanya Gallagher, with William Howell & The Coveralls',
  	"host_text" varchar DEFAULT 'A songwriters'' show in front of a live audience in downtown Pensacola, broadcast on WUWF 88.1.',
  	"host_portrait_id" integer,
  	"host_href" varchar,
  	"encores_heading" varchar DEFAULT 'The best past sets, Thursdays 7–8 p.m.',
  	"encores_text" varchar DEFAULT 'Except the first Thursday of the month, when RadioLive is live.',
  	"encores_link_label" varchar DEFAULT 'Open the audio archive',
  	"encores_href" varchar DEFAULT '/podcasts',
  	"support_heading" varchar DEFAULT 'Keep the music live.',
  	"support_text" varchar DEFAULT 'Direct your WUWF membership to RadioLive. It pays the artists, keeps the equipment current and keeps every show free on the air.',
  	"support_button_label" varchar DEFAULT 'Give to RadioLive',
  	"support_href" varchar DEFAULT '/support',
  	"support_note" varchar DEFAULT 'On the donation form, choose "Count my gift as support for RadioLive."',
  	"visit_heading" varchar DEFAULT 'Plan your visit',
  	"membership_heading" varchar,
  	"membership_text" varchar,
  	"membership_contact_name" varchar,
  	"membership_contact_email" varchar,
  	"membership_contact_phone" varchar,
  	"membership_href" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  CREATE TABLE "sponsorship_interests" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_budgets" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_hub_hero_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_hub_not_an_ad_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"text" varchar
  );
  
  CREATE TABLE "sponsorship_hub_goals_items_lines" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"channel" varchar,
  	"what" varchar,
  	"detail" varchar,
  	"price" varchar
  );
  
  CREATE TABLE "sponsorship_hub_goals_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"title" varchar,
  	"lead" varchar,
  	"total" varchar,
  	"span" varchar
  );
  
  CREATE TABLE "sponsorship_hub_places_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"body" varchar,
  	"detail" varchar,
  	"price" varchar,
  	"page" "enum_sponsorship_hub_places_items_page" DEFAULT 'onAir' NOT NULL
  );
  
  CREATE TABLE "sponsorship_hub_why_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"text" varchar NOT NULL,
  	"compare" varchar
  );
  
  CREATE TABLE "sponsorship_hub_who_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_hub_testimonials_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"quote" varchar,
  	"name" varchar,
  	"role" varchar
  );
  
  CREATE TABLE "sponsorship_hub_faq_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"question" varchar,
  	"answer" varchar,
  	"link_label" varchar,
  	"link_href" varchar
  );
  
  CREATE TABLE "sponsorship_on_air_buy_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"title" varchar,
  	"text" varchar,
  	"price" varchar,
  	"anchor" "enum_sponsorship_on_air_buy_items_anchor" DEFAULT 'rates' NOT NULL
  );
  
  CREATE TABLE "sponsorship_on_air_rates_dayparts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar NOT NULL,
  	"when" varchar,
  	"open" numeric NOT NULL,
  	"m3" numeric NOT NULL,
  	"m6" numeric NOT NULL,
  	"y1" numeric NOT NULL
  );
  
  CREATE TABLE "sponsorship_on_air_rates_credit_counts" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"count" numeric NOT NULL
  );
  
  CREATE TABLE "sponsorship_on_air_programs_names" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_on_air_packages_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"price" numeric NOT NULL,
  	"value" numeric NOT NULL
  );
  
  CREATE TABLE "sponsorship_on_air_pay_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"text" varchar
  );
  
  CREATE TABLE "sponsorship_digital_website_placements" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"detail" varchar,
  	"size" varchar,
  	"price" varchar
  );
  
  CREATE TABLE "sponsorship_digital_app_placements" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"detail" varchar,
  	"size" varchar,
  	"price" varchar
  );
  
  CREATE TABLE "sponsorship_digital_newsletter_placements" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar,
  	"detail" varchar,
  	"size" varchar,
  	"price" varchar
  );
  
  CREATE TABLE "sponsorship_digital_rules_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"text" varchar
  );
  
  CREATE TABLE "sponsorship_events_show_up_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_events_every_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"text" varchar
  );
  
  CREATE TABLE "sponsorship_programs_levels" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"description" varchar,
  	"price" varchar
  );
  
  CREATE TABLE "sponsorship_programs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"kind" "enum_sponsorship_programs_kind" DEFAULT 'live-series' NOT NULL,
  	"status" "enum_sponsorship_programs_status" DEFAULT 'open' NOT NULL,
  	"description" varchar NOT NULL,
  	"recognition" varchar,
  	"page_url" varchar
  );
  
  CREATE TABLE "sponsorship_audience_wuwf_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_audience_small_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_audience_small_skeptical" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_audience_halo_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_audience_halo_comparison" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"label" varchar,
  	"npr" numeric,
  	"commercial" numeric
  );
  
  CREATE TABLE "sponsorship_audience_national_stats" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_audience_national_glance" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_audience_sectors_items_local" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_audience_sectors_items_national" (
  	"_order" integer NOT NULL,
  	"_parent_id" varchar NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"value" varchar NOT NULL,
  	"text" varchar NOT NULL
  );
  
  CREATE TABLE "sponsorship_audience_sectors_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"name" varchar NOT NULL,
  	"short" varchar,
  	"title" varchar,
  	"lead" varchar
  );
  
  CREATE TABLE "sponsorship_guidelines_includes_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"text" varchar
  );
  
  CREATE TABLE "sponsorship_guidelines_leaves_out_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"examples" varchar
  );
  
  CREATE TABLE "sponsorship_guidelines_side_pairs" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"ad" varchar,
  	"credit" varchar
  );
  
  CREATE TABLE "sponsorship_guidelines_rules_items" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"heading" varchar,
  	"text" varchar
  );
  
  CREATE TABLE "sponsorship" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"phone" varchar,
  	"address" varchar,
  	"service_line" varchar,
  	"inquiry_email" varchar,
  	"inquiry_notice" varchar,
  	"example_name" varchar,
  	"example_line" varchar,
  	"example_website" varchar,
  	"nav_title" varchar,
  	"nav_hub" varchar,
  	"nav_on_air" varchar,
  	"nav_digital" varchar,
  	"nav_events" varchar,
  	"nav_audience" varchar,
  	"nav_guidelines" varchar,
  	"hub_hero_eyebrow" varchar,
  	"hub_hero_title" varchar,
  	"hub_hero_body" varchar,
  	"hub_hero_link_label" varchar,
  	"hub_hero_link_href" varchar,
  	"hub_hero_primary_label" varchar,
  	"hub_hero_secondary_label" varchar,
  	"hub_hero_source" varchar,
  	"hub_not_an_ad_show" boolean DEFAULT true,
  	"hub_not_an_ad_eyebrow" varchar,
  	"hub_not_an_ad_title" varchar,
  	"hub_not_an_ad_body" varchar,
  	"hub_not_an_ad_link_label" varchar,
  	"hub_not_an_ad_source" varchar,
  	"hub_goals_show" boolean DEFAULT true,
  	"hub_goals_eyebrow" varchar,
  	"hub_goals_title" varchar,
  	"hub_goals_body" varchar,
  	"hub_goals_looks_like_label" varchar,
  	"hub_goals_cta_label" varchar,
  	"hub_goals_events_goal_name" varchar,
  	"hub_goals_events_goal_title" varchar,
  	"hub_goals_events_goal_lead" varchar,
  	"hub_goals_events_goal_total" varchar,
  	"hub_goals_events_goal_span" varchar,
  	"hub_goals_events_goal_line_price" varchar,
  	"hub_places_show" boolean DEFAULT true,
  	"hub_places_eyebrow" varchar,
  	"hub_places_title" varchar,
  	"hub_places_body" varchar,
  	"hub_places_note_title" varchar,
  	"hub_places_note_text" varchar,
  	"hub_places_note_link_label" varchar,
  	"hub_why_show" boolean DEFAULT true,
  	"hub_why_eyebrow" varchar,
  	"hub_why_title" varchar,
  	"hub_why_body" varchar,
  	"hub_why_link_label" varchar,
  	"hub_why_source" varchar,
  	"hub_who_show" boolean DEFAULT true,
  	"hub_who_eyebrow" varchar,
  	"hub_who_title" varchar,
  	"hub_who_body" varchar,
  	"hub_who_source" varchar,
  	"hub_who_link_label" varchar,
  	"hub_testimonials_show" boolean DEFAULT true,
  	"hub_testimonials_eyebrow" varchar,
  	"hub_testimonials_title" varchar,
  	"hub_testimonials_body" varchar,
  	"hub_faq_show" boolean DEFAULT true,
  	"hub_faq_eyebrow" varchar,
  	"hub_faq_title" varchar,
  	"hub_faq_body" varchar,
  	"hub_inquiry_eyebrow" varchar,
  	"hub_inquiry_title" varchar,
  	"hub_inquiry_body" varchar,
  	"hub_inquiry_contact_title" varchar,
  	"hub_inquiry_submit_label" varchar,
  	"hub_inquiry_sending_label" varchar,
  	"hub_inquiry_guidelines_note" varchar,
  	"hub_inquiry_guidelines_link" varchar,
  	"hub_inquiry_labels_name" varchar,
  	"hub_inquiry_labels_organization" varchar,
  	"hub_inquiry_labels_email" varchar,
  	"hub_inquiry_labels_phone" varchar,
  	"hub_inquiry_labels_interests" varchar,
  	"hub_inquiry_labels_budget" varchar,
  	"hub_inquiry_labels_message" varchar,
  	"hub_inquiry_labels_required" varchar,
  	"hub_inquiry_thanks_title" varchar,
  	"hub_inquiry_not_set_up_message" varchar,
  	"hub_inquiry_failed_message" varchar,
  	"hub_inquiry_thanks_prefix" varchar,
  	"on_air_hero_eyebrow" varchar,
  	"on_air_hero_title" varchar,
  	"on_air_hero_body" varchar,
  	"on_air_hero_link_label" varchar,
  	"on_air_hero_link_href" varchar,
  	"on_air_hero_quote" varchar,
  	"on_air_hero_quote_label" varchar,
  	"on_air_hero_quote_note" varchar,
  	"on_air_credit_show" boolean DEFAULT true,
  	"on_air_credit_eyebrow" varchar,
  	"on_air_credit_title" varchar,
  	"on_air_credit_body" varchar,
  	"on_air_credit_includes_title" varchar,
  	"on_air_credit_includes_text" varchar,
  	"on_air_credit_leaves_title" varchar,
  	"on_air_credit_leaves_text" varchar,
  	"on_air_credit_link_label" varchar,
  	"on_air_buy_show" boolean DEFAULT true,
  	"on_air_buy_eyebrow" varchar,
  	"on_air_buy_title" varchar,
  	"on_air_buy_body" varchar,
  	"on_air_rates_show" boolean DEFAULT true,
  	"on_air_rates_eyebrow" varchar,
  	"on_air_rates_title" varchar,
  	"on_air_rates_body" varchar,
  	"on_air_rates_prepay_percent" numeric,
  	"on_air_rates_nonprofit_percent" numeric,
  	"on_air_rates_note" varchar,
  	"on_air_rates_estimator_eyebrow" varchar,
  	"on_air_rates_estimator_title" varchar,
  	"on_air_rates_estimator_disclaimer" varchar,
  	"on_air_rates_estimator_cta" varchar,
  	"on_air_rates_commitment_label" varchar,
  	"on_air_rates_credits_label" varchar,
  	"on_air_sharing_title" varchar,
  	"on_air_sharing_text" varchar,
  	"on_air_carpool_show" boolean DEFAULT true,
  	"on_air_carpool_eyebrow" varchar,
  	"on_air_carpool_title" varchar,
  	"on_air_carpool_body" varchar,
  	"on_air_carpool_words" numeric,
  	"on_air_carpool_six_months" numeric,
  	"on_air_carpool_one_year" numeric,
  	"on_air_carpool_per_day_note" varchar,
  	"on_air_carpool_slots_note" varchar,
  	"on_air_carpool_cta_label" varchar,
  	"on_air_programs_show" boolean DEFAULT true,
  	"on_air_programs_eyebrow" varchar,
  	"on_air_programs_title" varchar,
  	"on_air_programs_body" varchar,
  	"on_air_programs_choose_label" varchar,
  	"on_air_packages_show" boolean DEFAULT true,
  	"on_air_packages_eyebrow" varchar,
  	"on_air_packages_title" varchar,
  	"on_air_packages_body" varchar,
  	"on_air_packages_open_drive_rate" numeric,
  	"on_air_packages_new_drive_rate" numeric,
  	"on_air_packages_package_label" varchar,
  	"on_air_packages_note" varchar,
  	"on_air_pay_show" boolean DEFAULT true,
  	"on_air_pay_cta_title" varchar,
  	"on_air_pay_cta_text" varchar,
  	"on_air_pay_cta_label" varchar,
  	"digital_hero_eyebrow" varchar,
  	"digital_hero_title" varchar,
  	"digital_hero_body" varchar,
  	"digital_hero_link_label" varchar,
  	"digital_hero_link_href" varchar,
  	"digital_website_show" boolean DEFAULT true,
  	"digital_website_eyebrow" varchar,
  	"digital_website_title" varchar,
  	"digital_website_body" varchar,
  	"digital_app_show" boolean DEFAULT true,
  	"digital_app_eyebrow" varchar,
  	"digital_app_title" varchar,
  	"digital_app_body" varchar,
  	"digital_app_illustration_note" varchar,
  	"digital_newsletter_show" boolean DEFAULT true,
  	"digital_newsletter_eyebrow" varchar,
  	"digital_newsletter_title" varchar,
  	"digital_newsletter_body" varchar,
  	"digital_package_show" boolean DEFAULT true,
  	"digital_package_eyebrow" varchar,
  	"digital_package_title" varchar,
  	"digital_package_body" varchar,
  	"digital_package_price" numeric,
  	"digital_package_price_suffix" varchar,
  	"digital_rules_show" boolean DEFAULT true,
  	"digital_rules_eyebrow" varchar,
  	"digital_rules_title" varchar,
  	"digital_rules_body" varchar,
  	"digital_closing_title" varchar,
  	"digital_closing_text" varchar,
  	"digital_closing_label" varchar,
  	"events_hero_eyebrow" varchar,
  	"events_hero_title" varchar,
  	"events_hero_body" varchar,
  	"events_hero_link_label" varchar,
  	"events_hero_link_href" varchar,
  	"events_show_up_show" boolean DEFAULT true,
  	"events_show_up_title" varchar,
  	"events_show_up_source" varchar,
  	"events_show_up_link_label" varchar,
  	"events_open_eyebrow" varchar,
  	"events_open_title_one" varchar,
  	"events_open_title_two" varchar,
  	"events_open_title_many" varchar,
  	"events_open_empty_text" varchar,
  	"events_open_talk_label" varchar,
  	"events_open_more_label" varchar,
  	"events_open_levels_label" varchar,
  	"events_open_recognition_label" varchar,
  	"events_every_show" boolean DEFAULT true,
  	"events_every_eyebrow" varchar,
  	"events_every_title" varchar,
  	"events_every_note" varchar,
  	"events_closing_title" varchar,
  	"events_closing_text" varchar,
  	"events_closing_label" varchar,
  	"audience_hero_eyebrow" varchar,
  	"audience_hero_title" varchar,
  	"audience_hero_body" varchar,
  	"audience_hero_link_label" varchar,
  	"audience_hero_link_href" varchar,
  	"audience_wuwf_show" boolean DEFAULT true,
  	"audience_wuwf_eyebrow" varchar,
  	"audience_wuwf_title" varchar,
  	"audience_wuwf_body" varchar,
  	"audience_wuwf_source" varchar,
  	"audience_small_show" boolean DEFAULT true,
  	"audience_small_eyebrow" varchar,
  	"audience_small_title" varchar,
  	"audience_small_body" varchar,
  	"audience_small_skeptical_title" varchar,
  	"audience_small_source" varchar,
  	"audience_halo_show" boolean DEFAULT true,
  	"audience_halo_eyebrow" varchar,
  	"audience_halo_title" varchar,
  	"audience_halo_body" varchar,
  	"audience_halo_compare_title" varchar,
  	"audience_halo_npr_label" varchar,
  	"audience_halo_commercial_label" varchar,
  	"audience_halo_caveat" varchar,
  	"audience_halo_source" varchar,
  	"audience_national_show" boolean DEFAULT true,
  	"audience_national_eyebrow" varchar,
  	"audience_national_title" varchar,
  	"audience_national_body" varchar,
  	"audience_national_source" varchar,
  	"audience_national_glance_title" varchar,
  	"audience_national_glance_source" varchar,
  	"audience_sectors_show" boolean DEFAULT true,
  	"audience_sectors_eyebrow" varchar,
  	"audience_sectors_title" varchar,
  	"audience_sectors_body" varchar,
  	"audience_sectors_local_label" varchar,
  	"audience_sectors_national_label" varchar,
  	"audience_sectors_talk_label" varchar,
  	"audience_sectors_source" varchar,
  	"audience_closing_title" varchar,
  	"audience_closing_text" varchar,
  	"audience_closing_label" varchar,
  	"guidelines_hero_eyebrow" varchar,
  	"guidelines_hero_title" varchar,
  	"guidelines_hero_body" varchar,
  	"guidelines_hero_link_label" varchar,
  	"guidelines_hero_link_href" varchar,
  	"guidelines_includes_show" boolean DEFAULT true,
  	"guidelines_includes_eyebrow" varchar,
  	"guidelines_includes_title" varchar,
  	"guidelines_leaves_out_show" boolean DEFAULT true,
  	"guidelines_leaves_out_eyebrow" varchar,
  	"guidelines_leaves_out_title" varchar,
  	"guidelines_side_show" boolean DEFAULT true,
  	"guidelines_side_eyebrow" varchar,
  	"guidelines_side_title" varchar,
  	"guidelines_side_body" varchar,
  	"guidelines_side_ad_label" varchar,
  	"guidelines_side_credit_label" varchar,
  	"guidelines_rules_show" boolean DEFAULT true,
  	"guidelines_rules_eyebrow" varchar,
  	"guidelines_rules_title" varchar,
  	"guidelines_rules_source" varchar,
  	"guidelines_closing_title" varchar,
  	"guidelines_closing_text" varchar,
  	"guidelines_closing_label" varchar,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "pages" ADD COLUMN "hero_type" "enum_pages_hero_type" DEFAULT 'lowImpact';
  ALTER TABLE "pages" ADD COLUMN "hero_rich_text" jsonb;
  ALTER TABLE "pages" ADD COLUMN "hero_media_id" integer;
  ALTER TABLE "pages" ADD COLUMN "layout" jsonb;
  ALTER TABLE "_pages_v" ADD COLUMN "version_hero_type" "enum__pages_v_version_hero_type" DEFAULT 'lowImpact';
  ALTER TABLE "_pages_v" ADD COLUMN "version_hero_rich_text" jsonb;
  ALTER TABLE "_pages_v" ADD COLUMN "version_hero_media_id" integer;
  ALTER TABLE "_pages_v" ADD COLUMN "version_layout" jsonb;
  ALTER TABLE "pages_hero_links" ADD CONSTRAINT "pages_hero_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "pages_rels" ADD CONSTRAINT "pages_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_version_hero_links" ADD CONSTRAINT "_pages_v_version_hero_links_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_pages_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_pages_fk" FOREIGN KEY ("pages_id") REFERENCES "public"."pages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_pages_v_rels" ADD CONSTRAINT "_pages_v_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "listen_live_other_ways" ADD CONSTRAINT "listen_live_other_ways_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."listen_live"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "homepage_news_modules" ADD CONSTRAINT "homepage_news_modules_section_id_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."sections"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "homepage_news_modules" ADD CONSTRAINT "homepage_news_modules_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."homepage"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "homepage" ADD CONSTRAINT "homepage_lead_id_posts_id_fk" FOREIGN KEY ("lead_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "homepage" ADD CONSTRAINT "homepage_fellowship_feature_fellowship_id_fellowships_id_fk" FOREIGN KEY ("fellowship_feature_fellowship_id") REFERENCES "public"."fellowships"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "homepage" ADD CONSTRAINT "homepage_fellowship_feature_story_id_posts_id_fk" FOREIGN KEY ("fellowship_feature_story_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "homepage" ADD CONSTRAINT "homepage_video_row_series_id_series_id_fk" FOREIGN KEY ("video_row_series_id") REFERENCES "public"."series"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "homepage" ADD CONSTRAINT "homepage_podcasts_featured_show_id_productions_id_fk" FOREIGN KEY ("podcasts_featured_show_id") REFERENCES "public"."productions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "homepage" ADD CONSTRAINT "homepage_unearthing_episode_id_posts_id_fk" FOREIGN KEY ("unearthing_episode_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "homepage_rels" ADD CONSTRAINT "homepage_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."homepage"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "homepage_rels" ADD CONSTRAINT "homepage_rels_posts_fk" FOREIGN KEY ("posts_id") REFERENCES "public"."posts"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_levels_benefits" ADD CONSTRAINT "support_page_levels_benefits_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page_levels"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_levels_gift_benefits" ADD CONSTRAINT "support_page_levels_gift_benefits_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page_levels"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_levels" ADD CONSTRAINT "support_page_levels_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_message_tiers" ADD CONSTRAINT "support_page_message_tiers_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_give_hero_assurances" ADD CONSTRAINT "support_page_give_hero_assurances_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_give_card_monthly_amounts" ADD CONSTRAINT "support_page_give_card_monthly_amounts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_give_card_once_amounts" ADD CONSTRAINT "support_page_give_card_once_amounts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_give_card_any_benefits" ADD CONSTRAINT "support_page_give_card_any_benefits_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_give_where_items" ADD CONSTRAINT "support_page_give_where_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_give_monthly_items" ADD CONSTRAINT "support_page_give_monthly_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_give_more_items" ADD CONSTRAINT "support_page_give_more_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_give_after_steps" ADD CONSTRAINT "support_page_give_after_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_give_fellowships_commitments" ADD CONSTRAINT "support_page_give_fellowships_commitments_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_give_faq_items" ADD CONSTRAINT "support_page_give_faq_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_ways_groups" ADD CONSTRAINT "support_page_ways_groups_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_ways_panels_steps" ADD CONSTRAINT "support_page_ways_panels_steps_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page_ways_panels"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_ways_panels_notes" ADD CONSTRAINT "support_page_ways_panels_notes_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page_ways_panels"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_ways_panels" ADD CONSTRAINT "support_page_ways_panels_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_ways_details_rows" ADD CONSTRAINT "support_page_ways_details_rows_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_legacy_routes_items" ADD CONSTRAINT "support_page_legacy_routes_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_legacy_steps_items" ADD CONSTRAINT "support_page_legacy_steps_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_legacy_faq_items" ADD CONSTRAINT "support_page_legacy_faq_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_thanks_next" ADD CONSTRAINT "support_page_thanks_next_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "support_page_thanks_while_items" ADD CONSTRAINT "support_page_thanks_while_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."support_page"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "unearthing_hub" ADD CONSTRAINT "unearthing_hub_production_id_productions_id_fk" FOREIGN KEY ("production_id") REFERENCES "public"."productions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "unearthing_hub" ADD CONSTRAINT "unearthing_hub_featured_id_posts_id_fk" FOREIGN KEY ("featured_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "voyager_hub_staff" ADD CONSTRAINT "voyager_hub_staff_person_id_contributors_id_fk" FOREIGN KEY ("person_id") REFERENCES "public"."contributors"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "voyager_hub_staff" ADD CONSTRAINT "voyager_hub_staff_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."voyager_hub"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "voyager_hub" ADD CONSTRAINT "voyager_hub_identity_id_publishing_identities_id_fk" FOREIGN KEY ("identity_id") REFERENCES "public"."publishing_identities"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "voyager_hub" ADD CONSTRAINT "voyager_hub_featured_id_posts_id_fk" FOREIGN KEY ("featured_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "voyager_hub" ADD CONSTRAINT "voyager_hub_podcast_id_productions_id_fk" FOREIGN KEY ("podcast_id") REFERENCES "public"."productions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "voyager_hub_rels" ADD CONSTRAINT "voyager_hub_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."voyager_hub"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "voyager_hub_rels" ADD CONSTRAINT "voyager_hub_rels_sections_fk" FOREIGN KEY ("sections_id") REFERENCES "public"."sections"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "radiolive_hub_visit_items" ADD CONSTRAINT "radiolive_hub_visit_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."radiolive_hub"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "radiolive_hub" ADD CONSTRAINT "radiolive_hub_production_id_productions_id_fk" FOREIGN KEY ("production_id") REFERENCES "public"."productions"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "radiolive_hub" ADD CONSTRAINT "radiolive_hub_hero_photo_id_media_id_fk" FOREIGN KEY ("hero_photo_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "radiolive_hub" ADD CONSTRAINT "radiolive_hub_host_portrait_id_media_id_fk" FOREIGN KEY ("host_portrait_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "sponsorship_interests" ADD CONSTRAINT "sponsorship_interests_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_budgets" ADD CONSTRAINT "sponsorship_budgets_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_hub_hero_stats" ADD CONSTRAINT "sponsorship_hub_hero_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_hub_not_an_ad_items" ADD CONSTRAINT "sponsorship_hub_not_an_ad_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_hub_goals_items_lines" ADD CONSTRAINT "sponsorship_hub_goals_items_lines_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship_hub_goals_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_hub_goals_items" ADD CONSTRAINT "sponsorship_hub_goals_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_hub_places_items" ADD CONSTRAINT "sponsorship_hub_places_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_hub_why_stats" ADD CONSTRAINT "sponsorship_hub_why_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_hub_who_stats" ADD CONSTRAINT "sponsorship_hub_who_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_hub_testimonials_items" ADD CONSTRAINT "sponsorship_hub_testimonials_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_hub_faq_items" ADD CONSTRAINT "sponsorship_hub_faq_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_on_air_buy_items" ADD CONSTRAINT "sponsorship_on_air_buy_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_on_air_rates_dayparts" ADD CONSTRAINT "sponsorship_on_air_rates_dayparts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_on_air_rates_credit_counts" ADD CONSTRAINT "sponsorship_on_air_rates_credit_counts_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_on_air_programs_names" ADD CONSTRAINT "sponsorship_on_air_programs_names_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_on_air_packages_items" ADD CONSTRAINT "sponsorship_on_air_packages_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_on_air_pay_items" ADD CONSTRAINT "sponsorship_on_air_pay_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_digital_website_placements" ADD CONSTRAINT "sponsorship_digital_website_placements_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_digital_app_placements" ADD CONSTRAINT "sponsorship_digital_app_placements_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_digital_newsletter_placements" ADD CONSTRAINT "sponsorship_digital_newsletter_placements_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_digital_rules_items" ADD CONSTRAINT "sponsorship_digital_rules_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_events_show_up_stats" ADD CONSTRAINT "sponsorship_events_show_up_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_events_every_items" ADD CONSTRAINT "sponsorship_events_every_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_programs_levels" ADD CONSTRAINT "sponsorship_programs_levels_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship_programs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_programs" ADD CONSTRAINT "sponsorship_programs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_audience_wuwf_stats" ADD CONSTRAINT "sponsorship_audience_wuwf_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_audience_small_stats" ADD CONSTRAINT "sponsorship_audience_small_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_audience_small_skeptical" ADD CONSTRAINT "sponsorship_audience_small_skeptical_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_audience_halo_stats" ADD CONSTRAINT "sponsorship_audience_halo_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_audience_halo_comparison" ADD CONSTRAINT "sponsorship_audience_halo_comparison_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_audience_national_stats" ADD CONSTRAINT "sponsorship_audience_national_stats_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_audience_national_glance" ADD CONSTRAINT "sponsorship_audience_national_glance_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_audience_sectors_items_local" ADD CONSTRAINT "sponsorship_audience_sectors_items_local_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship_audience_sectors_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_audience_sectors_items_national" ADD CONSTRAINT "sponsorship_audience_sectors_items_national_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship_audience_sectors_items"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_audience_sectors_items" ADD CONSTRAINT "sponsorship_audience_sectors_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_guidelines_includes_items" ADD CONSTRAINT "sponsorship_guidelines_includes_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_guidelines_leaves_out_items" ADD CONSTRAINT "sponsorship_guidelines_leaves_out_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_guidelines_side_pairs" ADD CONSTRAINT "sponsorship_guidelines_side_pairs_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "sponsorship_guidelines_rules_items" ADD CONSTRAINT "sponsorship_guidelines_rules_items_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."sponsorship"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "pages_hero_links_order_idx" ON "pages_hero_links" USING btree ("_order");
  CREATE INDEX "pages_hero_links_parent_id_idx" ON "pages_hero_links" USING btree ("_parent_id");
  CREATE INDEX "pages_rels_order_idx" ON "pages_rels" USING btree ("order");
  CREATE INDEX "pages_rels_parent_idx" ON "pages_rels" USING btree ("parent_id");
  CREATE INDEX "pages_rels_path_idx" ON "pages_rels" USING btree ("path");
  CREATE INDEX "pages_rels_pages_id_idx" ON "pages_rels" USING btree ("pages_id");
  CREATE INDEX "pages_rels_posts_id_idx" ON "pages_rels" USING btree ("posts_id");
  CREATE INDEX "_pages_v_version_hero_links_order_idx" ON "_pages_v_version_hero_links" USING btree ("_order");
  CREATE INDEX "_pages_v_version_hero_links_parent_id_idx" ON "_pages_v_version_hero_links" USING btree ("_parent_id");
  CREATE INDEX "_pages_v_rels_order_idx" ON "_pages_v_rels" USING btree ("order");
  CREATE INDEX "_pages_v_rels_parent_idx" ON "_pages_v_rels" USING btree ("parent_id");
  CREATE INDEX "_pages_v_rels_path_idx" ON "_pages_v_rels" USING btree ("path");
  CREATE INDEX "_pages_v_rels_pages_id_idx" ON "_pages_v_rels" USING btree ("pages_id");
  CREATE INDEX "_pages_v_rels_posts_id_idx" ON "_pages_v_rels" USING btree ("posts_id");
  CREATE INDEX "listen_live_other_ways_order_idx" ON "listen_live_other_ways" USING btree ("_order");
  CREATE INDEX "listen_live_other_ways_parent_id_idx" ON "listen_live_other_ways" USING btree ("_parent_id");
  CREATE INDEX "homepage_news_modules_order_idx" ON "homepage_news_modules" USING btree ("_order");
  CREATE INDEX "homepage_news_modules_parent_id_idx" ON "homepage_news_modules" USING btree ("_parent_id");
  CREATE INDEX "homepage_news_modules_section_idx" ON "homepage_news_modules" USING btree ("section_id");
  CREATE INDEX "homepage_lead_idx" ON "homepage" USING btree ("lead_id");
  CREATE INDEX "homepage_fellowship_feature_fellowship_feature_fellowshi_idx" ON "homepage" USING btree ("fellowship_feature_fellowship_id");
  CREATE INDEX "homepage_fellowship_feature_fellowship_feature_story_idx" ON "homepage" USING btree ("fellowship_feature_story_id");
  CREATE INDEX "homepage_video_row_video_row_series_idx" ON "homepage" USING btree ("video_row_series_id");
  CREATE INDEX "homepage_podcasts_podcasts_featured_show_idx" ON "homepage" USING btree ("podcasts_featured_show_id");
  CREATE INDEX "homepage_unearthing_unearthing_episode_idx" ON "homepage" USING btree ("unearthing_episode_id");
  CREATE INDEX "homepage_rels_order_idx" ON "homepage_rels" USING btree ("order");
  CREATE INDEX "homepage_rels_parent_idx" ON "homepage_rels" USING btree ("parent_id");
  CREATE INDEX "homepage_rels_path_idx" ON "homepage_rels" USING btree ("path");
  CREATE INDEX "homepage_rels_posts_id_idx" ON "homepage_rels" USING btree ("posts_id");
  CREATE INDEX "support_page_levels_benefits_order_idx" ON "support_page_levels_benefits" USING btree ("_order");
  CREATE INDEX "support_page_levels_benefits_parent_id_idx" ON "support_page_levels_benefits" USING btree ("_parent_id");
  CREATE INDEX "support_page_levels_gift_benefits_order_idx" ON "support_page_levels_gift_benefits" USING btree ("_order");
  CREATE INDEX "support_page_levels_gift_benefits_parent_id_idx" ON "support_page_levels_gift_benefits" USING btree ("_parent_id");
  CREATE INDEX "support_page_levels_order_idx" ON "support_page_levels" USING btree ("_order");
  CREATE INDEX "support_page_levels_parent_id_idx" ON "support_page_levels" USING btree ("_parent_id");
  CREATE INDEX "support_page_message_tiers_order_idx" ON "support_page_message_tiers" USING btree ("_order");
  CREATE INDEX "support_page_message_tiers_parent_id_idx" ON "support_page_message_tiers" USING btree ("_parent_id");
  CREATE INDEX "support_page_give_hero_assurances_order_idx" ON "support_page_give_hero_assurances" USING btree ("_order");
  CREATE INDEX "support_page_give_hero_assurances_parent_id_idx" ON "support_page_give_hero_assurances" USING btree ("_parent_id");
  CREATE INDEX "support_page_give_card_monthly_amounts_order_idx" ON "support_page_give_card_monthly_amounts" USING btree ("_order");
  CREATE INDEX "support_page_give_card_monthly_amounts_parent_id_idx" ON "support_page_give_card_monthly_amounts" USING btree ("_parent_id");
  CREATE INDEX "support_page_give_card_once_amounts_order_idx" ON "support_page_give_card_once_amounts" USING btree ("_order");
  CREATE INDEX "support_page_give_card_once_amounts_parent_id_idx" ON "support_page_give_card_once_amounts" USING btree ("_parent_id");
  CREATE INDEX "support_page_give_card_any_benefits_order_idx" ON "support_page_give_card_any_benefits" USING btree ("_order");
  CREATE INDEX "support_page_give_card_any_benefits_parent_id_idx" ON "support_page_give_card_any_benefits" USING btree ("_parent_id");
  CREATE INDEX "support_page_give_where_items_order_idx" ON "support_page_give_where_items" USING btree ("_order");
  CREATE INDEX "support_page_give_where_items_parent_id_idx" ON "support_page_give_where_items" USING btree ("_parent_id");
  CREATE INDEX "support_page_give_monthly_items_order_idx" ON "support_page_give_monthly_items" USING btree ("_order");
  CREATE INDEX "support_page_give_monthly_items_parent_id_idx" ON "support_page_give_monthly_items" USING btree ("_parent_id");
  CREATE INDEX "support_page_give_more_items_order_idx" ON "support_page_give_more_items" USING btree ("_order");
  CREATE INDEX "support_page_give_more_items_parent_id_idx" ON "support_page_give_more_items" USING btree ("_parent_id");
  CREATE INDEX "support_page_give_after_steps_order_idx" ON "support_page_give_after_steps" USING btree ("_order");
  CREATE INDEX "support_page_give_after_steps_parent_id_idx" ON "support_page_give_after_steps" USING btree ("_parent_id");
  CREATE INDEX "support_page_give_fellowships_commitments_order_idx" ON "support_page_give_fellowships_commitments" USING btree ("_order");
  CREATE INDEX "support_page_give_fellowships_commitments_parent_id_idx" ON "support_page_give_fellowships_commitments" USING btree ("_parent_id");
  CREATE INDEX "support_page_give_faq_items_order_idx" ON "support_page_give_faq_items" USING btree ("_order");
  CREATE INDEX "support_page_give_faq_items_parent_id_idx" ON "support_page_give_faq_items" USING btree ("_parent_id");
  CREATE INDEX "support_page_ways_groups_order_idx" ON "support_page_ways_groups" USING btree ("_order");
  CREATE INDEX "support_page_ways_groups_parent_id_idx" ON "support_page_ways_groups" USING btree ("_parent_id");
  CREATE INDEX "support_page_ways_panels_steps_order_idx" ON "support_page_ways_panels_steps" USING btree ("_order");
  CREATE INDEX "support_page_ways_panels_steps_parent_id_idx" ON "support_page_ways_panels_steps" USING btree ("_parent_id");
  CREATE INDEX "support_page_ways_panels_notes_order_idx" ON "support_page_ways_panels_notes" USING btree ("_order");
  CREATE INDEX "support_page_ways_panels_notes_parent_id_idx" ON "support_page_ways_panels_notes" USING btree ("_parent_id");
  CREATE INDEX "support_page_ways_panels_order_idx" ON "support_page_ways_panels" USING btree ("_order");
  CREATE INDEX "support_page_ways_panels_parent_id_idx" ON "support_page_ways_panels" USING btree ("_parent_id");
  CREATE INDEX "support_page_ways_details_rows_order_idx" ON "support_page_ways_details_rows" USING btree ("_order");
  CREATE INDEX "support_page_ways_details_rows_parent_id_idx" ON "support_page_ways_details_rows" USING btree ("_parent_id");
  CREATE INDEX "support_page_legacy_routes_items_order_idx" ON "support_page_legacy_routes_items" USING btree ("_order");
  CREATE INDEX "support_page_legacy_routes_items_parent_id_idx" ON "support_page_legacy_routes_items" USING btree ("_parent_id");
  CREATE INDEX "support_page_legacy_steps_items_order_idx" ON "support_page_legacy_steps_items" USING btree ("_order");
  CREATE INDEX "support_page_legacy_steps_items_parent_id_idx" ON "support_page_legacy_steps_items" USING btree ("_parent_id");
  CREATE INDEX "support_page_legacy_faq_items_order_idx" ON "support_page_legacy_faq_items" USING btree ("_order");
  CREATE INDEX "support_page_legacy_faq_items_parent_id_idx" ON "support_page_legacy_faq_items" USING btree ("_parent_id");
  CREATE INDEX "support_page_thanks_next_order_idx" ON "support_page_thanks_next" USING btree ("_order");
  CREATE INDEX "support_page_thanks_next_parent_id_idx" ON "support_page_thanks_next" USING btree ("_parent_id");
  CREATE INDEX "support_page_thanks_while_items_order_idx" ON "support_page_thanks_while_items" USING btree ("_order");
  CREATE INDEX "support_page_thanks_while_items_parent_id_idx" ON "support_page_thanks_while_items" USING btree ("_parent_id");
  CREATE INDEX "unearthing_hub_production_idx" ON "unearthing_hub" USING btree ("production_id");
  CREATE INDEX "unearthing_hub_featured_idx" ON "unearthing_hub" USING btree ("featured_id");
  CREATE INDEX "voyager_hub_staff_order_idx" ON "voyager_hub_staff" USING btree ("_order");
  CREATE INDEX "voyager_hub_staff_parent_id_idx" ON "voyager_hub_staff" USING btree ("_parent_id");
  CREATE INDEX "voyager_hub_staff_person_idx" ON "voyager_hub_staff" USING btree ("person_id");
  CREATE INDEX "voyager_hub_identity_idx" ON "voyager_hub" USING btree ("identity_id");
  CREATE INDEX "voyager_hub_featured_idx" ON "voyager_hub" USING btree ("featured_id");
  CREATE INDEX "voyager_hub_podcast_idx" ON "voyager_hub" USING btree ("podcast_id");
  CREATE INDEX "voyager_hub_rels_order_idx" ON "voyager_hub_rels" USING btree ("order");
  CREATE INDEX "voyager_hub_rels_parent_idx" ON "voyager_hub_rels" USING btree ("parent_id");
  CREATE INDEX "voyager_hub_rels_path_idx" ON "voyager_hub_rels" USING btree ("path");
  CREATE INDEX "voyager_hub_rels_sections_id_idx" ON "voyager_hub_rels" USING btree ("sections_id");
  CREATE INDEX "radiolive_hub_visit_items_order_idx" ON "radiolive_hub_visit_items" USING btree ("_order");
  CREATE INDEX "radiolive_hub_visit_items_parent_id_idx" ON "radiolive_hub_visit_items" USING btree ("_parent_id");
  CREATE INDEX "radiolive_hub_production_idx" ON "radiolive_hub" USING btree ("production_id");
  CREATE INDEX "radiolive_hub_hero_photo_idx" ON "radiolive_hub" USING btree ("hero_photo_id");
  CREATE INDEX "radiolive_hub_host_host_portrait_idx" ON "radiolive_hub" USING btree ("host_portrait_id");
  CREATE INDEX "sponsorship_interests_order_idx" ON "sponsorship_interests" USING btree ("_order");
  CREATE INDEX "sponsorship_interests_parent_id_idx" ON "sponsorship_interests" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_budgets_order_idx" ON "sponsorship_budgets" USING btree ("_order");
  CREATE INDEX "sponsorship_budgets_parent_id_idx" ON "sponsorship_budgets" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_hub_hero_stats_order_idx" ON "sponsorship_hub_hero_stats" USING btree ("_order");
  CREATE INDEX "sponsorship_hub_hero_stats_parent_id_idx" ON "sponsorship_hub_hero_stats" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_hub_not_an_ad_items_order_idx" ON "sponsorship_hub_not_an_ad_items" USING btree ("_order");
  CREATE INDEX "sponsorship_hub_not_an_ad_items_parent_id_idx" ON "sponsorship_hub_not_an_ad_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_hub_goals_items_lines_order_idx" ON "sponsorship_hub_goals_items_lines" USING btree ("_order");
  CREATE INDEX "sponsorship_hub_goals_items_lines_parent_id_idx" ON "sponsorship_hub_goals_items_lines" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_hub_goals_items_order_idx" ON "sponsorship_hub_goals_items" USING btree ("_order");
  CREATE INDEX "sponsorship_hub_goals_items_parent_id_idx" ON "sponsorship_hub_goals_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_hub_places_items_order_idx" ON "sponsorship_hub_places_items" USING btree ("_order");
  CREATE INDEX "sponsorship_hub_places_items_parent_id_idx" ON "sponsorship_hub_places_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_hub_why_stats_order_idx" ON "sponsorship_hub_why_stats" USING btree ("_order");
  CREATE INDEX "sponsorship_hub_why_stats_parent_id_idx" ON "sponsorship_hub_why_stats" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_hub_who_stats_order_idx" ON "sponsorship_hub_who_stats" USING btree ("_order");
  CREATE INDEX "sponsorship_hub_who_stats_parent_id_idx" ON "sponsorship_hub_who_stats" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_hub_testimonials_items_order_idx" ON "sponsorship_hub_testimonials_items" USING btree ("_order");
  CREATE INDEX "sponsorship_hub_testimonials_items_parent_id_idx" ON "sponsorship_hub_testimonials_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_hub_faq_items_order_idx" ON "sponsorship_hub_faq_items" USING btree ("_order");
  CREATE INDEX "sponsorship_hub_faq_items_parent_id_idx" ON "sponsorship_hub_faq_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_on_air_buy_items_order_idx" ON "sponsorship_on_air_buy_items" USING btree ("_order");
  CREATE INDEX "sponsorship_on_air_buy_items_parent_id_idx" ON "sponsorship_on_air_buy_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_on_air_rates_dayparts_order_idx" ON "sponsorship_on_air_rates_dayparts" USING btree ("_order");
  CREATE INDEX "sponsorship_on_air_rates_dayparts_parent_id_idx" ON "sponsorship_on_air_rates_dayparts" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_on_air_rates_credit_counts_order_idx" ON "sponsorship_on_air_rates_credit_counts" USING btree ("_order");
  CREATE INDEX "sponsorship_on_air_rates_credit_counts_parent_id_idx" ON "sponsorship_on_air_rates_credit_counts" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_on_air_programs_names_order_idx" ON "sponsorship_on_air_programs_names" USING btree ("_order");
  CREATE INDEX "sponsorship_on_air_programs_names_parent_id_idx" ON "sponsorship_on_air_programs_names" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_on_air_packages_items_order_idx" ON "sponsorship_on_air_packages_items" USING btree ("_order");
  CREATE INDEX "sponsorship_on_air_packages_items_parent_id_idx" ON "sponsorship_on_air_packages_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_on_air_pay_items_order_idx" ON "sponsorship_on_air_pay_items" USING btree ("_order");
  CREATE INDEX "sponsorship_on_air_pay_items_parent_id_idx" ON "sponsorship_on_air_pay_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_digital_website_placements_order_idx" ON "sponsorship_digital_website_placements" USING btree ("_order");
  CREATE INDEX "sponsorship_digital_website_placements_parent_id_idx" ON "sponsorship_digital_website_placements" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_digital_app_placements_order_idx" ON "sponsorship_digital_app_placements" USING btree ("_order");
  CREATE INDEX "sponsorship_digital_app_placements_parent_id_idx" ON "sponsorship_digital_app_placements" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_digital_newsletter_placements_order_idx" ON "sponsorship_digital_newsletter_placements" USING btree ("_order");
  CREATE INDEX "sponsorship_digital_newsletter_placements_parent_id_idx" ON "sponsorship_digital_newsletter_placements" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_digital_rules_items_order_idx" ON "sponsorship_digital_rules_items" USING btree ("_order");
  CREATE INDEX "sponsorship_digital_rules_items_parent_id_idx" ON "sponsorship_digital_rules_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_events_show_up_stats_order_idx" ON "sponsorship_events_show_up_stats" USING btree ("_order");
  CREATE INDEX "sponsorship_events_show_up_stats_parent_id_idx" ON "sponsorship_events_show_up_stats" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_events_every_items_order_idx" ON "sponsorship_events_every_items" USING btree ("_order");
  CREATE INDEX "sponsorship_events_every_items_parent_id_idx" ON "sponsorship_events_every_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_programs_levels_order_idx" ON "sponsorship_programs_levels" USING btree ("_order");
  CREATE INDEX "sponsorship_programs_levels_parent_id_idx" ON "sponsorship_programs_levels" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_programs_order_idx" ON "sponsorship_programs" USING btree ("_order");
  CREATE INDEX "sponsorship_programs_parent_id_idx" ON "sponsorship_programs" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_audience_wuwf_stats_order_idx" ON "sponsorship_audience_wuwf_stats" USING btree ("_order");
  CREATE INDEX "sponsorship_audience_wuwf_stats_parent_id_idx" ON "sponsorship_audience_wuwf_stats" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_audience_small_stats_order_idx" ON "sponsorship_audience_small_stats" USING btree ("_order");
  CREATE INDEX "sponsorship_audience_small_stats_parent_id_idx" ON "sponsorship_audience_small_stats" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_audience_small_skeptical_order_idx" ON "sponsorship_audience_small_skeptical" USING btree ("_order");
  CREATE INDEX "sponsorship_audience_small_skeptical_parent_id_idx" ON "sponsorship_audience_small_skeptical" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_audience_halo_stats_order_idx" ON "sponsorship_audience_halo_stats" USING btree ("_order");
  CREATE INDEX "sponsorship_audience_halo_stats_parent_id_idx" ON "sponsorship_audience_halo_stats" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_audience_halo_comparison_order_idx" ON "sponsorship_audience_halo_comparison" USING btree ("_order");
  CREATE INDEX "sponsorship_audience_halo_comparison_parent_id_idx" ON "sponsorship_audience_halo_comparison" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_audience_national_stats_order_idx" ON "sponsorship_audience_national_stats" USING btree ("_order");
  CREATE INDEX "sponsorship_audience_national_stats_parent_id_idx" ON "sponsorship_audience_national_stats" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_audience_national_glance_order_idx" ON "sponsorship_audience_national_glance" USING btree ("_order");
  CREATE INDEX "sponsorship_audience_national_glance_parent_id_idx" ON "sponsorship_audience_national_glance" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_audience_sectors_items_local_order_idx" ON "sponsorship_audience_sectors_items_local" USING btree ("_order");
  CREATE INDEX "sponsorship_audience_sectors_items_local_parent_id_idx" ON "sponsorship_audience_sectors_items_local" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_audience_sectors_items_national_order_idx" ON "sponsorship_audience_sectors_items_national" USING btree ("_order");
  CREATE INDEX "sponsorship_audience_sectors_items_national_parent_id_idx" ON "sponsorship_audience_sectors_items_national" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_audience_sectors_items_order_idx" ON "sponsorship_audience_sectors_items" USING btree ("_order");
  CREATE INDEX "sponsorship_audience_sectors_items_parent_id_idx" ON "sponsorship_audience_sectors_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_guidelines_includes_items_order_idx" ON "sponsorship_guidelines_includes_items" USING btree ("_order");
  CREATE INDEX "sponsorship_guidelines_includes_items_parent_id_idx" ON "sponsorship_guidelines_includes_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_guidelines_leaves_out_items_order_idx" ON "sponsorship_guidelines_leaves_out_items" USING btree ("_order");
  CREATE INDEX "sponsorship_guidelines_leaves_out_items_parent_id_idx" ON "sponsorship_guidelines_leaves_out_items" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_guidelines_side_pairs_order_idx" ON "sponsorship_guidelines_side_pairs" USING btree ("_order");
  CREATE INDEX "sponsorship_guidelines_side_pairs_parent_id_idx" ON "sponsorship_guidelines_side_pairs" USING btree ("_parent_id");
  CREATE INDEX "sponsorship_guidelines_rules_items_order_idx" ON "sponsorship_guidelines_rules_items" USING btree ("_order");
  CREATE INDEX "sponsorship_guidelines_rules_items_parent_id_idx" ON "sponsorship_guidelines_rules_items" USING btree ("_parent_id");
  ALTER TABLE "pages" ADD CONSTRAINT "pages_hero_media_id_media_id_fk" FOREIGN KEY ("hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "_pages_v" ADD CONSTRAINT "_pages_v_version_hero_media_id_media_id_fk" FOREIGN KEY ("version_hero_media_id") REFERENCES "public"."media"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "pages_hero_hero_media_idx" ON "pages" USING btree ("hero_media_id");
  CREATE INDEX "_pages_v_version_hero_version_hero_media_idx" ON "_pages_v" USING btree ("version_hero_media_id");`)
}
