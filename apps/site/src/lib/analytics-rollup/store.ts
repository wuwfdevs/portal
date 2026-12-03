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
