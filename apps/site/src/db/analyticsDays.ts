import type { postgresAdapter } from '@payloadcms/db-postgres'
import { bigint, bigserial, boolean, date, doublePrecision, index, integer, pgTable, text, timestamp, unique } from '@payloadcms/db-postgres/drizzle/pg-core'

type SchemaHook = NonNullable<NonNullable<Parameters<typeof postgresAdapter>[0]['afterSchemaInit']>[number]>

/**
 * The Analytics screens' daily totals (`ANALYTICS.md`, "Rollup"), written once a night by the rollup job (`lib/analytics-rollup`) from PostHog,
 * and for the days before PostHog by the Chartbeat history import (`source = 'chartbeat'`). **Aggregates only:** no event, visitor, browser id,
 * address or page title is ever stored; titles, authors and sections are joined from Payload by content id when a screen is drawn.
 *
 * Plain tables beside Payload's, not collections, for the reason `placement_counts` is one: nothing here is edited, and a collection would
 * expose it through the public REST and GraphQL APIs. Declared through the adapter's schema hook so they are in Payload's migration snapshot.
 * Only the server touches them, through `lib/analytics-rollup/store.ts`. A day is a station day (America/Chicago). `environment` is the
 * PostHog environment the events came from (`production`, `preview`), so staging's numbers never mix with the public site's.
 *
 * Re-running a day replaces it: the job deletes the day's rows for its environment and source, and writes them again, in one transaction.
 * No foreign keys: a deleted story keeps its history.
 */
export const analyticsDaysSchema: SchemaHook = ({ schema }) => {
  const seconds = (name: string) => bigint(name, { mode: 'number' }).notNull().default(0)
  const count = (name: string) => integer(name).notNull().default(0)

  const contentDays = pgTable(
    'analytics_content_days',
    {
      id: bigserial('id', { mode: 'number' }).primaryKey(),
      day: date('day', { mode: 'string' }).notNull(),
      environment: text('environment').notNull(),
      source: text('source').notNull(),
      /** `post` (a story or an episode), `show` (a show's page) or `clip` (a short video). */
      contentType: text('content_type').notNull(),
      contentId: integer('content_id').notNull(),
      views: count('views'),
      uniques: count('uniques'),
      qualityViews: count('quality_views'),
      attentionViews: count('attention_views'),
      readSeconds: seconds('read_seconds'),
      listenSeconds: seconds('listen_seconds'),
      watchSeconds: seconds('watch_seconds'),
      scrollPctSum: seconds('scroll_pct_sum'),
      engagedReads: count('engaged_reads'),
      audioStarts: count('audio_starts'),
      audioCompletes: count('audio_completes'),
      videoStarts: count('video_starts'),
      videoCompletes: count('video_completes'),
      appealsSeen: count('appeals_seen'),
      appealsClicked: count('appeals_clicked'),
      supportSessions: count('support_sessions'),
      /** Its `content_viewed` views in a visit, and those followed by another page view (recirculation per piece of content; PostHog only). */
      sessionViews: count('session_views'),
      recirculated: count('recirculated'),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
    },
    (t) => [
      unique('analytics_content_days_key').on(t.day, t.environment, t.source, t.contentType, t.contentId),
      index('analytics_content_days_content_idx').on(t.contentType, t.contentId, t.day),
    ],
  )

  const siteDays = pgTable(
    'analytics_site_days',
    {
      id: bigserial('id', { mode: 'number' }).primaryKey(),
      day: date('day', { mode: 'string' }).notNull(),
      environment: text('environment').notNull(),
      source: text('source').notNull(),
      /** `total` (value `all`), `source`, `device`, `region`, `frequency`, `length` or `format`. */
      dimension: text('dimension').notNull(),
      value: text('value').notNull(),
      views: count('views'),
      uniques: count('uniques'),
      sessions: count('sessions'),
      recirculated: count('recirculated'),
      qualityViews: count('quality_views'),
      readSeconds: seconds('read_seconds'),
      listenSeconds: seconds('listen_seconds'),
      watchSeconds: seconds('watch_seconds'),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
    },
    (t) => [unique('analytics_site_days_key').on(t.day, t.environment, t.source, t.dimension, t.value)],
  )

  const supportDays = pgTable(
    'analytics_support_days',
    {
      id: bigserial('id', { mode: 'number' }).primaryKey(),
      day: date('day', { mode: 'string' }).notNull(),
      environment: text('environment').notNull(),
      /** `total` (value `all`), `surface`, `format`, `frequency`, `choice` (the gift frequency chosen) or `arrival` (how a visit with a click arrived). */
      dimension: text('dimension').notNull(),
      value: text('value').notNull(),
      appealsSeen: count('appeals_seen'),
      appealsClicked: count('appeals_clicked'),
      giveVisits: count('give_visits'),
      formClicks: count('form_clicks'),
      sessions: count('sessions'),
      /** On the `total` row: the surge rule's inputs and answer (`lib/analytics-rollup/thresholds.ts`); null on every other row. */
      trailingMean: doublePrecision('trailing_mean'),
      historyDays: integer('history_days'),
      surge: boolean('surge'),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
    },
    (t) => [unique('analytics_support_days_key').on(t.day, t.environment, t.dimension, t.value)],
  )

  /**
   * Each piece of content's day by how its visits arrived (`source`), the referring site (`referrer`, its busiest ten by name and `other`),
   * `device`, `region` and the browser's `frequency`: the Content screen's breakdowns, flags, chart by source and Referrers tab for one
   * section or author. PostHog only (Chartbeat's history has no visits), so unlike the other tables it has no `source` column.
   */
  const contentVisitDays = pgTable(
    'analytics_content_visit_days',
    {
      id: bigserial('id', { mode: 'number' }).primaryKey(),
      day: date('day', { mode: 'string' }).notNull(),
      environment: text('environment').notNull(),
      contentType: text('content_type').notNull(),
      contentId: integer('content_id').notNull(),
      dimension: text('dimension').notNull(),
      value: text('value').notNull(),
      views: count('views'),
      qualityViews: count('quality_views'),
      uniques: count('uniques'),
      readSeconds: seconds('read_seconds'),
      listenSeconds: seconds('listen_seconds'),
      watchSeconds: seconds('watch_seconds'),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
    },
    (t) => [
      unique('analytics_content_visit_days_key').on(t.day, t.environment, t.contentType, t.contentId, t.dimension, t.value),
      index('analytics_content_visit_days_day_idx').on(t.environment, t.day, t.dimension),
    ],
  )

  /**
   * Each page that is not content (the home page, a hub, a section's, topic's or person's list, a calendar event, the lists with no record; the
   * `page_viewed` and `page_attention` events) by day: its totals (`dimension` `total`, value `all`) and its views by its visits' source,
   * referring site, device, region and frequency. Its own table so no editorial figure ever counts a page. PostHog only, like the visit rows.
   * `page_id` is text: a record's id, or a list page's fixed name.
   */
  const pageDays = pgTable(
    'analytics_page_days',
    {
      id: bigserial('id', { mode: 'number' }).primaryKey(),
      day: date('day', { mode: 'string' }).notNull(),
      environment: text('environment').notNull(),
      pageKind: text('page_kind').notNull(),
      pageId: text('page_id').notNull(),
      dimension: text('dimension').notNull(),
      value: text('value').notNull(),
      views: count('views'),
      uniques: count('uniques'),
      qualityViews: count('quality_views'),
      attentionViews: count('attention_views'),
      readSeconds: seconds('read_seconds'),
      scrollPctSum: seconds('scroll_pct_sum'),
      supportSessions: count('support_sessions'),
      appealsSeen: count('appeals_seen'),
      appealsClicked: count('appeals_clicked'),
      updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'string' }).notNull().defaultNow(),
    },
    (t) => [
      unique('analytics_page_days_key').on(t.day, t.environment, t.pageKind, t.pageId, t.dimension, t.value),
      index('analytics_page_days_day_idx').on(t.environment, t.day, t.dimension),
    ],
  )

  return {
    ...schema,
    tables: { ...schema.tables, analytics_page_days: pageDays, analytics_content_visit_days: contentVisitDays, analytics_content_days: contentDays, analytics_site_days: siteDays, analytics_support_days: supportDays },
  }
}
