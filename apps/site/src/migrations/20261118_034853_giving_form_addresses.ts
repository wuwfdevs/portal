import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/**
 * WUWF's donation platform has a separate form for a sustaining (monthly) gift and for a one-time gift, and a form where a sustainer changes
 * their gift. This adds the columns for them, the monthly-gift question's link and the vehicles panel's second button.
 *
 * It used to write the giving pages' starting wording into the global through the Local API and fill those addresses (all three are the ones
 * Grove's own giving pages link to, read 2026-11-18). That write was taken out when phase 7 of PAGE-BLOCKS.md dropped the global (2026-12-08,
 * under the owner's exception for pushed migrations while the site is still a test): the same values are now `givingStarterAsMigrated()`
 * (`lib/giving/starter.ts`), which writes the pages, and `GIVING_SETTINGS_STARTER`, which the `settings_starters` migration writes.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "support_page_give_faq_items" ADD COLUMN "link_label" varchar;
  ALTER TABLE "support_page_give_faq_items" ADD COLUMN "link_href" varchar;
  ALTER TABLE "support_page_ways_panels" ADD COLUMN "secondary_label" varchar;
  ALTER TABLE "support_page_ways_panels" ADD COLUMN "secondary_href" varchar;
  ALTER TABLE "support_page_legacy_faq_items" ADD COLUMN "link_label" varchar;
  ALTER TABLE "support_page_legacy_faq_items" ADD COLUMN "link_href" varchar;
  ALTER TABLE "support_page" ADD COLUMN "donation_form_monthly_address" varchar;
  ALTER TABLE "support_page" ADD COLUMN "donation_form_once_address" varchar;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "support_page_give_faq_items" DROP COLUMN "link_label";
  ALTER TABLE "support_page_give_faq_items" DROP COLUMN "link_href";
  ALTER TABLE "support_page_ways_panels" DROP COLUMN "secondary_label";
  ALTER TABLE "support_page_ways_panels" DROP COLUMN "secondary_href";
  ALTER TABLE "support_page_legacy_faq_items" DROP COLUMN "link_label";
  ALTER TABLE "support_page_legacy_faq_items" DROP COLUMN "link_href";
  ALTER TABLE "support_page" DROP COLUMN "donation_form_monthly_address";
  ALTER TABLE "support_page" DROP COLUMN "donation_form_once_address";`)
}
