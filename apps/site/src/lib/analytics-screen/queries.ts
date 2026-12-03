// The questions the Content screen asks PostHog directly, as HogQL. Pure. Everything else it reads from the daily tables; today (which has no
// row until tonight's rollup) is asked with the rollup's own queries (`lib/analytics-rollup/queries.ts`) and shaped the same way.
//
// As in the rollup, every value in a query is a checked day, a fixed word or a checked whole-number id.

import { addDays, STATION_TIME_ZONE } from '@/lib/analytics-rollup/days'
import { sourceOf } from '@/lib/analytics-rollup/classify'
import { between, type RollupEnvironment } from '@/lib/analytics-rollup/queries'

import type { SeriesPoint } from './report'

/** The most content ids a filtered hourly chart names (one section's or author's stories seen in a day are far fewer); past it, the first ones. */
export const HOURLY_MAX_IDS = 500

/**
 * Attention seconds for one day by hour (station time) and by how the visit arrived (PostHog's session table: the visit's first referrer and
 * campaign tags, the same inputs `sourceOf` reads in the rollup): the whole site's, pages' reading included, as the site totals count it. With
 * `postIds`, only those stories' and episodes' attention.
 */
export function hourlyQuery(day: string, environment: RollupEnvironment, postIds: readonly number[] | null = null): string {
  const w = between(day, addDays(day, 1), environment)
  let only = ''
  if (postIds) {
    const ids = postIds.filter((id) => Number.isInteger(id) && id > 0).slice(0, HOURLY_MAX_IDS)
    only = ids.length
      ? ` and properties.content_kind in ('story', 'episode') and properties.content_id in (${ids.map((id) => `'${id}'`).join(', ')})`
      : ' and false'
  }
  return `select toHour(toTimeZone(timestamp, '${STATION_TIME_ZONE}')) as hour,
      session.$entry_referring_domain, session.$entry_utm_medium, session.$entry_utm_source,
      sum(coalesce(toInt(properties.read_seconds), 0)), sum(coalesce(toInt(properties.listen_seconds), 0)), sum(coalesce(toInt(properties.watch_seconds), 0))
    from events where ${w} and ${postIds ? `event = 'content_attention'${only}` : `event in ('content_attention', 'page_attention')`}
    group by 1, 2, 3, 4 limit 50000`
}

/** The hourly query's rows as chart points: each hour's total, and each hour by source. */
export function shapeHourly(rows: readonly unknown[][]): SeriesPoint[] {
  const out = new Map<string, SeriesPoint>()
  const num = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0)
  const str = (v: unknown) => (typeof v === 'string' && v ? v : null)
  for (const [hour, referrer, medium, utmSource, read, listen, watch] of rows) {
    const h = Number(hour)
    if (!Number.isInteger(h) || h < 0 || h > 23) continue
    for (const [dimension, value] of [
      ['total', 'all'],
      ['source', sourceOf(str(referrer), str(medium), str(utmSource))],
    ] as const) {
      const k = `${h}:${dimension}:${value}`
      const p = out.get(k) ?? { bucket: String(h), dimension, value, readSeconds: 0, listenSeconds: 0, watchSeconds: 0 }
      p.readSeconds += num(read)
      p.listenSeconds += num(listen)
      p.watchSeconds += num(watch)
      out.set(k, p)
    }
  }
  return [...out.values()]
}
