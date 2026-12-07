// "Most popular": the List block's popularity ordering (`ANALYTICS.md`, "Most popular"). Pure: no Payload, no Next, no clock (callers pass the
// station's yesterday). The loader (`lib/section-data/load.ts`) reads the daily rows and the records; everything that decides the order is here.
//
// The rules (owner, 2026-12-07):
//  - The window is the last 1, 3 or 7 station days, ending YESTERDAY (the nightly rollup has not closed today; until it has closed yesterday, the
//    day before, `windowEndOf`).
//  - Rank by quality views (a page view with at least 15 attention seconds), ties broken by attention seconds (read + listen + watch).
//  - Recent days weigh more (`dayWeights`), so a story cannot hold its place for the whole window on readers it gained by being listed.
//  - An item needs the small-numbers floor (`FLAG_MIN_VIEWS`, 25 views in the window, unweighted) to be ranked at all.
//  - Anything published before the window began is left out, so an evergreen piece cannot settle in.
//  - An editor's "Never show these" list, and on a story's page the story itself, are left out.
// The result is ids only. No count is ever shown to a reader.

import { addDays, isDay, STATION_TIME_ZONE } from '@/lib/analytics-rollup/days'
import { FLAG_MIN_VIEWS } from '@/lib/analytics-rollup/thresholds'
import { zonedInstant } from '@/lib/events/schedule'

/** The windows an editor can choose ("Popular over"), in days. */
export const POPULAR_WINDOWS = [1, 3, 7] as const
export type PopularWindow = (typeof POPULAR_WINDOWS)[number]
export const DEFAULT_POPULAR_WINDOW: PopularWindow = 3

/** Each day before yesterday counts this fraction of the day after it: yesterday 1, the day before 0.7, then 0.49, ... */
export const POPULAR_DECAY = 0.7

/** The cache tag of every popularity read. The nightly rollup revalidates it when a day is finished (`jobs/analyticsRollup.ts`). */
export const POPULAR_TAG = 'popular'

/** A window chosen on a block, read defensively: a stored "1", "3" or "7" (a select stores text), else the default. */
export function popularWindowOf(value: unknown): PopularWindow {
  const n = typeof value === 'string' ? Number(value) : value
  return (POPULAR_WINDOWS as readonly unknown[]).includes(n) ? (n as PopularWindow) : DEFAULT_POPULAR_WINDOW
}

/**
 * The last day of the window: yesterday once the nightly rollup has written it, else the day before. Between the station's midnight and the rollup
 * (about 3:20 a.m.) yesterday has no row yet, and a one-day list would otherwise go blank every night. `rolled` holds the days the table has
 * (any source) among those two. Never earlier than the day before yesterday: older figures are not "popular now", so a stopped rollup empties the
 * list rather than freezing it.
 */
export function windowEndOf(yesterday: string, rolled: ReadonlySet<string>): string {
  if (!isDay(yesterday)) throw new Error('Not a day')
  if (rolled.has(yesterday)) return yesterday
  const before = addDays(yesterday, -1)
  return rolled.has(before) ? before : yesterday
}

/** The window's days, oldest first: `days` station days ending `yesterday`. */
export function popularWindow(yesterday: string, days: PopularWindow): { from: string; to: string; days: string[] } {
  if (!isDay(yesterday)) throw new Error('Not a day')
  const list = Array.from({ length: days }, (_, i) => addDays(yesterday, i - (days - 1)))
  return { from: list[0]!, to: yesterday, days: list }
}

/** Each window day's weight: yesterday 1, each earlier day `POPULAR_DECAY` times the day after it. A day outside the window weighs nothing. */
export function dayWeights(yesterday: string, days: PopularWindow, decay = POPULAR_DECAY): Map<string, number> {
  const { days: list } = popularWindow(yesterday, days)
  return new Map(list.map((day, i) => [day, decay ** (list.length - 1 - i)]))
}

/** The instant the window began: midnight, station time, of its first day. A record published before it is left out. */
export function windowStart(yesterday: string, days: PopularWindow): Date {
  return zonedInstant(popularWindow(yesterday, days).from, '00:00', STATION_TIME_ZONE)
}

/** One piece of content's day, as the daily table holds it (one source per day already chosen: PostHog, else Chartbeat). */
export interface PopularDayRow {
  day: string
  contentId: number
  views: number
  qualityViews: number
  readSeconds: number
  listenSeconds: number
  watchSeconds: number
}

export interface RankedItem {
  contentId: number
  /** Weighted quality views: what the order is by. */
  score: number
  /** Weighted attention seconds: the tie-break. */
  attention: number
  /** Views in the window, unweighted: what the floor is checked against. */
  views: number
}

/**
 * The content in the window that clears the floor, most popular first: weighted quality views, then weighted attention seconds, then the higher
 * id (the newer record) so the order is the same on every read. Rows outside the window are ignored.
 */
export function rankPopular(rows: readonly PopularDayRow[], opts: { yesterday: string; days: PopularWindow; floor?: number }): RankedItem[] {
  const weights = dayWeights(opts.yesterday, opts.days)
  const floor = opts.floor ?? FLAG_MIN_VIEWS
  const by = new Map<number, RankedItem>()
  for (const r of rows) {
    const w = weights.get(r.day)
    if (w === undefined || !Number.isInteger(r.contentId)) continue
    const item = by.get(r.contentId) ?? { contentId: r.contentId, score: 0, attention: 0, views: 0 }
    item.score += w * Math.max(0, r.qualityViews)
    item.attention += w * Math.max(0, r.readSeconds + r.listenSeconds + r.watchSeconds)
    item.views += Math.max(0, r.views)
    by.set(r.contentId, item)
  }
  return [...by.values()].filter((i) => i.views >= floor).sort((a, b) => b.score - a.score || b.attention - a.attention || b.contentId - a.contentId)
}

/**
 * The records a Most popular list shows, in rank order: those the List's own read found (published, readable, inside its section, topic or show),
 * published since the window began, and not left out. `records` may come in any order; a ranked id with no record (unpublished, deleted, outside
 * the List's filter) simply drops out. Fewer than `count` qualify: fewer are shown; none: an empty list (never the newest instead).
 */
export function pickPopular<R extends { id: number | string; publishedAt?: string | null }>(
  ranked: readonly Pick<RankedItem, 'contentId'>[],
  records: readonly R[],
  opts: {
    since: Date
    leaveOut?: readonly (number | string)[]
    count: number
    /** For a record that is not itself a story (a short video): the story it came from, which the "Never show these" list leaves it out by instead of its own id. */
    storyOf?: (record: R) => number | string | null
  },
): R[] {
  const byId = new Map(records.map((r) => [String(r.id), r]))
  const out = new Set((opts.leaveOut ?? []).map(String))
  const since = opts.since.getTime()
  const picked: R[] = []
  for (const { contentId } of ranked) {
    if (picked.length >= Math.max(0, opts.count)) break
    const record = byId.get(String(contentId))
    if (!record) continue
    // The list names stories (posts). A short video is another collection, so its own id is never compared with it (ids could collide): only its story's.
    const story = opts.storyOf ? opts.storyOf(record) : contentId
    if (story != null && out.has(String(story))) continue
    const published = record.publishedAt ? Date.parse(record.publishedAt) : NaN
    if (!Number.isFinite(published) || published < since) continue
    picked.push(record)
  }
  return picked
}
