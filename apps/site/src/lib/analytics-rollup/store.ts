import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import { addDays, isDay } from './days'
import type { RollupEnvironment } from './queries'
import type { ContentDayRow, SiteDayRow, SupportDayRow } from './shape'
import { isSurge, SURGE_WINDOW_DAYS, trailingMean } from './thresholds'

/**
 * The only code that touches the Analytics daily tables (`src/db/analyticsDays.ts`). Server only (no `server-only` marker: the Payload CLI loads
 * it through the jobs config). Every value is a parameter; a day is checked before it is used.
 */

type Query = ReturnType<typeof sql>
type Db = { execute: (query: Query) => Promise<{ rows?: unknown[] }>; transaction: <T>(fn: (tx: Db) => Promise<T>) => Promise<T> }
const db = (payload: Payload): Db => (payload.db as unknown as { drizzle: Db }).drizzle

export type DataSource = 'posthog' | 'chartbeat'

const CHUNK = 400

async function insertChunks<T>(tx: Db, rows: readonly T[], head: Query, values: (r: T) => Query): Promise<void> {
  for (let i = 0; i < rows.length; i += CHUNK) {
    const chunk = rows.slice(i, i + CHUNK)
    await tx.execute(sql`${head} VALUES ${sql.join(chunk.map(values), sql`, `)}`)
  }
}

export interface DayWrite {
  day: string
  environment: RollupEnvironment
  source: DataSource
  content: readonly ContentDayRow[]
  site: readonly SiteDayRow[]
  /** PostHog only: Chartbeat has no support figures. */
  support?: readonly SupportDayRow[]
}

/**
 * Replace one day's rows for one environment and source with these, in one transaction, then work out the day's surge flag from the days
 * before it. Re-running a day gives the same rows. Returns the surge inputs it stored (PostHog days only).
 */
export async function replaceDay(payload: Payload, write: DayWrite): Promise<{ surge: boolean; trailingMean: number | null } | null> {
  const { day, environment, source } = write
  if (!isDay(day)) throw new Error('Not a day')
  return db(payload).transaction(async (tx) => {
    await tx.execute(sql`DELETE FROM analytics_content_days WHERE day = ${day}::date AND environment = ${environment} AND source = ${source}`)
    await tx.execute(sql`DELETE FROM analytics_site_days WHERE day = ${day}::date AND environment = ${environment} AND source = ${source}`)
    await insertChunks(
      tx,
      write.content,
      sql`INSERT INTO analytics_content_days (day, environment, source, content_type, content_id, views, uniques, quality_views, attention_views, read_seconds,
        listen_seconds, watch_seconds, scroll_pct_sum, engaged_reads, audio_starts, audio_completes, video_starts, video_completes, appeals_seen, appeals_clicked, support_sessions)`,
      (r) => sql`(${day}::date, ${environment}, ${source}, ${r.contentType}, ${r.contentId}, ${r.views}, ${r.uniques}, ${r.qualityViews}, ${r.attentionViews}, ${r.readSeconds},
        ${r.listenSeconds}, ${r.watchSeconds}, ${r.scrollPctSum}, ${r.engagedReads}, ${r.audioStarts}, ${r.audioCompletes}, ${r.videoStarts}, ${r.videoCompletes},
        ${r.appealsSeen}, ${r.appealsClicked}, ${r.supportSessions})`,
    )
    await insertChunks(
      tx,
      write.site,
      sql`INSERT INTO analytics_site_days (day, environment, source, dimension, value, views, uniques, sessions, recirculated, quality_views, read_seconds, listen_seconds, watch_seconds)`,
      (r) => sql`(${day}::date, ${environment}, ${source}, ${r.dimension}, ${r.value}, ${r.views}, ${r.uniques}, ${r.sessions}, ${r.recirculated}, ${r.qualityViews},
        ${r.readSeconds}, ${r.listenSeconds}, ${r.watchSeconds})`,
    )
    if (!write.support) return null

    await tx.execute(sql`DELETE FROM analytics_support_days WHERE day = ${day}::date AND environment = ${environment}`)
    const earlier = await tx.execute(sql`
      SELECT form_clicks FROM analytics_support_days
      WHERE environment = ${environment} AND dimension = 'total' AND day >= ${addDays(day, -SURGE_WINDOW_DAYS)}::date AND day < ${day}::date
      ORDER BY day`)
    const history = ((earlier.rows ?? []) as { form_clicks: unknown }[]).map((r) => Number(r.form_clicks) || 0)
    const { mean, days } = trailingMean(history)
    const clicks = write.support.find((r) => r.dimension === 'total')?.formClicks ?? 0
    const surge = isSurge({ clicks, trailingMean: mean })
    await insertChunks(
      tx,
      write.support,
      sql`INSERT INTO analytics_support_days (day, environment, dimension, value, appeals_seen, appeals_clicked, give_visits, form_clicks, sessions, trailing_mean, history_days, surge)`,
      (r) => {
        const total = r.dimension === 'total'
        return sql`(${day}::date, ${environment}, ${r.dimension}, ${r.value}, ${r.appealsSeen}, ${r.appealsClicked}, ${r.giveVisits}, ${r.formClicks}, ${r.sessions},
          ${total ? mean : null}, ${total ? days : null}, ${total ? surge : null})`
      },
    )
    return { surge, trailingMean: mean }
  })
}

/** The days in a range that already have PostHog rows for an environment: the backfill skips them unless told to redo. */
export async function rolledUpDays(payload: Payload, environment: RollupEnvironment, from: string, to: string): Promise<Set<string>> {
  if (!isDay(from) || !isDay(to)) return new Set()
  const result = await db(payload).execute(sql`
    SELECT DISTINCT to_char(day, 'YYYY-MM-DD') AS day FROM analytics_site_days
    WHERE environment = ${environment} AND source = 'posthog' AND dimension = 'total' AND day BETWEEN ${from}::date AND ${to}::date`)
  return new Set(((result.rows ?? []) as { day: string }[]).map((r) => r.day))
}

// ── Reading, for the Analytics screens ───────────────────────────────────────────────────────────────────────────────────────────────────
//
// A day is read from PostHog's rows when it has them, else from Chartbeat's: the two never add up for the same day.

const CHOSEN_DAYS = (environment: RollupEnvironment, from: string, to: string) => sql`
  SELECT t.day, t.source FROM analytics_site_days t
  WHERE t.environment = ${environment} AND t.dimension = 'total' AND t.day BETWEEN ${from}::date AND ${to}::date
    AND (t.source = 'posthog' OR NOT EXISTS (
      SELECT 1 FROM analytics_site_days p WHERE p.environment = t.environment AND p.dimension = 'total' AND p.source = 'posthog' AND p.day = t.day))`

const n = (v: unknown): number => {
  const x = Number(v)
  return Number.isFinite(x) ? x : 0
}

export interface StoredRange {
  content: ContentDayRow[]
  site: SiteDayRow[]
  /** Per day: the total, each source and each format (for the chart). */
  series: { bucket: string; dimension: 'total' | 'source' | 'format'; value: string; readSeconds: number; listenSeconds: number; watchSeconds: number }[]
  hasChartbeat: boolean
  daysWithData: number
}

/** Reading, listening and watching per day for some stories (the chart under a section or author filter): ids are checked integers. */
export async function readPostDays(
  payload: Payload,
  environment: RollupEnvironment,
  from: string,
  to: string,
  postIds: readonly number[],
): Promise<{ day: string; readSeconds: number; listenSeconds: number; watchSeconds: number }[]> {
  if (!isDay(from) || !isDay(to)) throw new Error('Not a day')
  const ids = [...new Set(postIds.filter((id) => Number.isSafeInteger(id) && id > 0))]
  if (!ids.length) return []
  const out = new Map<string, { day: string; readSeconds: number; listenSeconds: number; watchSeconds: number }>()
  const d = db(payload)
  for (let i = 0; i < ids.length; i += CHUNK) {
    const chunk = ids.slice(i, i + CHUNK)
    const res = await d.execute(sql`
      SELECT to_char(c.day, 'YYYY-MM-DD') AS day, sum(c.read_seconds) read_seconds, sum(c.listen_seconds) listen_seconds, sum(c.watch_seconds) watch_seconds
      FROM analytics_content_days c JOIN (${CHOSEN_DAYS(environment, from, to)}) ch ON ch.day = c.day AND ch.source = c.source
      WHERE c.environment = ${environment} AND c.content_type = 'post' AND c.content_id IN (${sql.join(
        chunk.map((id) => sql`${id}`),
        sql`, `,
      )})
      GROUP BY c.day`)
    for (const r of (res.rows ?? []) as Record<string, unknown>[]) {
      const day = String(r.day)
      const o = out.get(day) ?? { day, readSeconds: 0, listenSeconds: 0, watchSeconds: 0 }
      o.readSeconds += n(r.read_seconds)
      o.listenSeconds += n(r.listen_seconds)
      o.watchSeconds += n(r.watch_seconds)
      out.set(day, o)
    }
  }
  return [...out.values()].sort((a, b) => a.day.localeCompare(b.day))
}

/** The daily tables summed over `from`–`to` for one environment. */
export async function readRange(payload: Payload, environment: RollupEnvironment, from: string, to: string): Promise<StoredRange> {
  if (!isDay(from) || !isDay(to)) throw new Error('Not a day')
  const d = db(payload)
  const chosen = await d.execute(sql`SELECT to_char(day, 'YYYY-MM-DD') AS day, source FROM (${CHOSEN_DAYS(environment, from, to)}) c`)
  const days = (chosen.rows ?? []) as { day: string; source: string }[]
  const content = await d.execute(sql`
    SELECT c.content_type, c.content_id, sum(c.views) views, sum(c.uniques) uniques, sum(c.quality_views) quality_views, sum(c.attention_views) attention_views,
      sum(c.read_seconds) read_seconds, sum(c.listen_seconds) listen_seconds, sum(c.watch_seconds) watch_seconds, sum(c.scroll_pct_sum) scroll_pct_sum,
      sum(c.engaged_reads) engaged_reads, sum(c.audio_starts) audio_starts, sum(c.audio_completes) audio_completes, sum(c.video_starts) video_starts,
      sum(c.video_completes) video_completes, sum(c.appeals_seen) appeals_seen, sum(c.appeals_clicked) appeals_clicked, sum(c.support_sessions) support_sessions
    FROM analytics_content_days c JOIN (${CHOSEN_DAYS(environment, from, to)}) ch ON ch.day = c.day AND ch.source = c.source
    WHERE c.environment = ${environment}
    GROUP BY c.content_type, c.content_id`)
  const site = await d.execute(sql`
    SELECT s.dimension, s.value, sum(s.views) views, sum(s.uniques) uniques, sum(s.sessions) sessions, sum(s.recirculated) recirculated,
      sum(s.quality_views) quality_views, sum(s.read_seconds) read_seconds, sum(s.listen_seconds) listen_seconds, sum(s.watch_seconds) watch_seconds
    FROM analytics_site_days s JOIN (${CHOSEN_DAYS(environment, from, to)}) ch ON ch.day = s.day AND ch.source = s.source
    WHERE s.environment = ${environment}
    GROUP BY s.dimension, s.value`)
  const series = await d.execute(sql`
    SELECT to_char(s.day, 'YYYY-MM-DD') AS day, s.dimension, s.value, s.read_seconds, s.listen_seconds, s.watch_seconds
    FROM analytics_site_days s JOIN (${CHOSEN_DAYS(environment, from, to)}) ch ON ch.day = s.day AND ch.source = s.source
    WHERE s.environment = ${environment} AND s.dimension IN ('total', 'source', 'format')`)
  return {
    content: ((content.rows ?? []) as Record<string, unknown>[]).map((r) => ({
      contentType: String(r.content_type) as ContentDayRow['contentType'],
      contentId: n(r.content_id),
      views: n(r.views),
      uniques: n(r.uniques),
      qualityViews: n(r.quality_views),
      attentionViews: n(r.attention_views),
      readSeconds: n(r.read_seconds),
      listenSeconds: n(r.listen_seconds),
      watchSeconds: n(r.watch_seconds),
      scrollPctSum: n(r.scroll_pct_sum),
      engagedReads: n(r.engaged_reads),
      audioStarts: n(r.audio_starts),
      audioCompletes: n(r.audio_completes),
      videoStarts: n(r.video_starts),
      videoCompletes: n(r.video_completes),
      appealsSeen: n(r.appeals_seen),
      appealsClicked: n(r.appeals_clicked),
      supportSessions: n(r.support_sessions),
    })),
    site: ((site.rows ?? []) as Record<string, unknown>[]).map((r) => ({
      dimension: String(r.dimension) as SiteDayRow['dimension'],
      value: String(r.value),
      views: n(r.views),
      uniques: n(r.uniques),
      sessions: n(r.sessions),
      recirculated: n(r.recirculated),
      qualityViews: n(r.quality_views),
      readSeconds: n(r.read_seconds),
      listenSeconds: n(r.listen_seconds),
      watchSeconds: n(r.watch_seconds),
    })),
    series: ((series.rows ?? []) as Record<string, unknown>[]).map((r) => ({
      bucket: String(r.day),
      dimension: String(r.dimension) as 'total' | 'source' | 'format',
      value: String(r.value),
      readSeconds: n(r.read_seconds),
      listenSeconds: n(r.listen_seconds),
      watchSeconds: n(r.watch_seconds),
    })),
    hasChartbeat: days.some((x) => x.source === 'chartbeat'),
    daysWithData: days.length,
  }
}

/** The first day the tables hold for an environment (any source), for All time; null when they are empty. */
export async function earliestDay(payload: Payload, environment: RollupEnvironment): Promise<string | null> {
  const result = await db(payload).execute(sql`SELECT to_char(min(day), 'YYYY-MM-DD') AS day FROM analytics_site_days WHERE environment = ${environment} AND dimension = 'total'`)
  const day = ((result.rows ?? []) as { day: string | null }[])[0]?.day ?? null
  return day && isDay(day) ? day : null
}

// ── Reading support, for Analytics > Support ─────────────────────────────────────────────────────────────────────────────────────────────
//
// Support rows come from PostHog only (Chartbeat has none), so there is no choice of source per day.

/** One day's support totals, with the surge test the rollup stored for it. */
export interface SupportDay {
  day: string
  appealsSeen: number
  appealsClicked: number
  giveVisits: number
  formClicks: number
  /** Visits that day (the total row's `sessions`). */
  sessions: number
  trailingMean: number | null
  historyDays: number
  surge: boolean
}

const supportRow = (r: Record<string, unknown>): SupportDayRow => ({
  dimension: String(r.dimension) as SupportDayRow['dimension'],
  value: String(r.value),
  appealsSeen: n(r.appeals_seen),
  appealsClicked: n(r.appeals_clicked),
  giveVisits: n(r.give_visits),
  formClicks: n(r.form_clicks),
  sessions: n(r.sessions),
})

/** Every day's total row in `from`–`to`, and every breakdown summed over the range. */
export async function readSupportRange(payload: Payload, environment: RollupEnvironment, from: string, to: string): Promise<{ days: SupportDay[]; rows: SupportDayRow[] }> {
  if (!isDay(from) || !isDay(to)) throw new Error('Not a day')
  const d = db(payload)
  const days = await d.execute(sql`
    SELECT to_char(day, 'YYYY-MM-DD') AS day, appeals_seen, appeals_clicked, give_visits, form_clicks, sessions, trailing_mean, history_days, surge
    FROM analytics_support_days
    WHERE environment = ${environment} AND dimension = 'total' AND day BETWEEN ${from}::date AND ${to}::date
    ORDER BY day`)
  const rows = await d.execute(sql`
    SELECT dimension, value, sum(appeals_seen) appeals_seen, sum(appeals_clicked) appeals_clicked, sum(give_visits) give_visits,
      sum(form_clicks) form_clicks, sum(sessions) sessions
    FROM analytics_support_days
    WHERE environment = ${environment} AND day BETWEEN ${from}::date AND ${to}::date
    GROUP BY dimension, value`)
  return {
    days: ((days.rows ?? []) as Record<string, unknown>[]).map((r) => ({
      day: String(r.day),
      appealsSeen: n(r.appeals_seen),
      appealsClicked: n(r.appeals_clicked),
      giveVisits: n(r.give_visits),
      formClicks: n(r.form_clicks),
      sessions: n(r.sessions),
      trailingMean: r.trailing_mean === null || r.trailing_mean === undefined ? null : n(r.trailing_mean),
      historyDays: n(r.history_days),
      surge: r.surge === true,
    })),
    rows: ((rows.rows ?? []) as Record<string, unknown>[]).map(supportRow),
  }
}

/**
 * One day, for the surge panel: how the visits that clicked through to the donation form arrived (`arrival` rows), and the content seen
 * earlier in those visits (`support_sessions` per story, episode or clip, PostHog rows only).
 */
export async function readSupportDay(
  payload: Payload,
  environment: RollupEnvironment,
  day: string,
): Promise<{ arrival: SupportDayRow[]; content: { contentType: ContentDayRow['contentType']; contentId: number; visits: number }[] }> {
  if (!isDay(day)) throw new Error('Not a day')
  const d = db(payload)
  const arrival = await d.execute(sql`
    SELECT dimension, value, appeals_seen, appeals_clicked, give_visits, form_clicks, sessions FROM analytics_support_days
    WHERE environment = ${environment} AND day = ${day}::date AND dimension = 'arrival'`)
  const content = await d.execute(sql`
    SELECT content_type, content_id, support_sessions FROM analytics_content_days
    WHERE environment = ${environment} AND day = ${day}::date AND source = 'posthog' AND support_sessions > 0
    ORDER BY support_sessions DESC, content_type, content_id LIMIT 200`)
  return {
    arrival: ((arrival.rows ?? []) as Record<string, unknown>[]).map(supportRow),
    content: ((content.rows ?? []) as Record<string, unknown>[]).map((r) => ({
      contentType: String(r.content_type) as ContentDayRow['contentType'],
      contentId: n(r.content_id),
      visits: n(r.support_sessions),
    })),
  }
}

/** The form clicks of the stored days before `day` (at most the surge window), oldest first: today's surge test uses them as the rollup does. */
export async function formClicksBefore(payload: Payload, environment: RollupEnvironment, day: string): Promise<number[]> {
  if (!isDay(day)) throw new Error('Not a day')
  const earlier = await db(payload).execute(sql`
    SELECT form_clicks FROM analytics_support_days
    WHERE environment = ${environment} AND dimension = 'total' AND day >= ${addDays(day, -SURGE_WINDOW_DAYS)}::date AND day < ${day}::date
    ORDER BY day`)
  return ((earlier.rows ?? []) as { form_clicks: unknown }[]).map((r) => n(r.form_clicks))
}
