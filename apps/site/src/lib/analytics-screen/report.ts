// The Content screen's figures, from the rows of the daily tables summed over a range. Pure: no Payload, no React, no fetching.
//
// Definitions (`ANALYTICS.md`, "Definitions" and "The rollup"): attention minutes are reading, listening and watching together; reading
// minutes and average engaged time are reading only (average engaged time = reading seconds / page views), to compare with Chartbeat; a quality
// view is a page view of content with at least 15 attention seconds; recirculation is the share of page views followed by another in the same
// visit. Small numbers follow `lib/analytics-rollup/thresholds.ts`: flags need 25 views, a count under 10 reads "fewer than 10".
//
// Under a section or author filter the visit breakdowns, the chart by source and the Referrers tab come from the stories' own visit rows
// (`analytics_content_visit_days`, PostHog's days only), and recirculation from the stories' own views.
//
// Pages that are not content (the home page, hubs, section lists, events: `analytics_page_days`) are their own rows: they are listed on the
// Stories tab marked "Page" and count in the site's totals, but never in a section, author or topic, a filter, or story length.

import type { ContentDayRow, ContentType, ContentVisitRow, PageDayRow, SiteDayRow } from '@/lib/analytics-rollup/shape'
import { countLabel, FLAG_HIGH_MULTIPLE, FLAG_LOW_MULTIPLE, flagsAllowed, showsCount, SHOW_MIN_COUNT } from '@/lib/analytics-rollup/thresholds'

import { bucketOf, bucketsOf, type Grain } from './range'

// ── Inputs ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

/** One day's (or, for a one-day range, one hour's) seconds for one chart series. `bucket` is a day, or an hour 0–23. */
export interface SeriesPoint {
  bucket: string
  dimension: 'total' | 'source' | 'format'
  value: string
  readSeconds: number
  listenSeconds: number
  watchSeconds: number
}

/** What the record says about a piece of content, joined by id (`load.ts`). */
export interface ContentInfo {
  title: string
  /** Its address on the site, when it has one. */
  href: string | null
  adminHref: string | null
  kind: 'story' | 'episode' | 'show' | 'clip'
  /** A post's own format (`web`, `audio`, `video`, `live`); null for a show or a clip. */
  format: string | null
  publishedDay: string | null
  section: { id: number; title: string } | null
  authors: { id: number; name: string }[]
  topics: { id: number; title: string }[]
}

export type ContentKey = `${ContentType}:${number}`
export const keyOf = (r: { contentType: ContentType; contentId: number }): ContentKey => `${r.contentType}:${r.contentId}`

/** What the record says about a page that is not content (`load.ts`). `label` says what kind of page it is ("Front page", "Section page"). */
export interface PageInfo {
  title: string
  href: string | null
  adminHref: string | null
  label: string
}

export type PageKey = `page:${string}:${string}`
export const pageKeyOf = (r: { pageKind: string; pageId: string }): PageKey => `page:${r.pageKind}:${r.pageId}`

export interface RangeRows {
  /** Each piece of content's rows summed over the range. */
  content: ContentDayRow[]
  /** Each site breakdown value summed over the range (uniques are a sum of days). */
  site: SiteDayRow[]
  /** Each page's total row summed over the range (PostHog's days only). */
  pages: PageDayRow[]
  /** For the chart: per day (or hour), the total, by source and by format. */
  series: SeriesPoint[]
  /** Whether any day in the range is Chartbeat's history (reading measures only). */
  hasChartbeat: boolean
  /** Days in the range that have rows. */
  daysWithData: number
}

/** A filter on section or author: only posts in it count, and the site-wide breakdowns are not available. */
export interface ContentFilter {
  section: number | null
  author: number | null
}

export const noFilter: ContentFilter = { section: null, author: null }
export const isFiltered = (f: ContentFilter) => f.section !== null || f.author !== null

export function filterContent(rows: readonly ContentDayRow[], info: ReadonlyMap<ContentKey, ContentInfo>, filter: ContentFilter): ContentDayRow[] {
  if (!isFiltered(filter)) return [...rows]
  return rows.filter((r) => {
    const i = info.get(keyOf(r))
    if (!i || r.contentType !== 'post') return false
    if (filter.section !== null && i.section?.id !== filter.section) return false
    if (filter.author !== null && !i.authors.some((a) => a.id === filter.author)) return false
    return true
  })
}

// ── Formatting ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const minutes = (seconds: number): number => Math.round(seconds / 60)
export const fmtNumber = (n: number): string => Math.round(n).toLocaleString('en-US')
/** m:ss, or h:mm:ss from an hour. */
export function fmtDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = String(s % 60).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}
export const fmtPercent = (part: number, whole: number): string => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : '—')

// ── Attention ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface Attention {
  seconds: number
  readSeconds: number
  listenSeconds: number
  watchSeconds: number
}

const sumOf = (rows: readonly { readSeconds: number; listenSeconds: number; watchSeconds: number }[]): Attention => {
  const a = { seconds: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0 }
  for (const r of rows) {
    a.readSeconds += r.readSeconds
    a.listenSeconds += r.listenSeconds
    a.watchSeconds += r.watchSeconds
  }
  a.seconds = a.readSeconds + a.listenSeconds + a.watchSeconds
  return a
}

/** The range's attention: the site total, or the filtered content's. */
export function attentionOf(rows: RangeRows, content: readonly ContentDayRow[], filter: ContentFilter): Attention {
  if (isFiltered(filter)) return sumOf(content)
  return sumOf(rows.site.filter((r) => r.dimension === 'total'))
}

// ── Tiles ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type TileKey = 'pageviews' | 'quality' | 'uniques' | 'avgEngaged' | 'recirculation' | 'readingMinutes'

export const TILE_LABEL: Record<TileKey, string> = {
  pageviews: 'Pageviews',
  quality: 'Quality views',
  uniques: 'Uniques',
  avgEngaged: 'Avg. engaged time',
  recirculation: 'Recirculation',
  readingMinutes: 'Reading minutes',
}

/** The raw figures behind the tiles; null when not available (a site-wide figure under a filter). */
export type Figures = Record<TileKey, number | null>

export interface Uniques {
  value: number
  /** True when the figure is a sum of days (Chartbeat days, or a range past PostHog's retention), never a count of people. */
  summed: boolean
}

/** The figures for a range. `uniques` is the range's count of browsers (`uniquesPlan`), or null to sum the days. */
export function figuresOf(rows: RangeRows, content: readonly ContentDayRow[], filter: ContentFilter, uniques: Uniques | null): { figures: Figures; uniquesSummed: boolean } {
  if (isFiltered(filter)) {
    const views = content.reduce((n, r) => n + r.views, 0)
    const read = content.reduce((n, r) => n + r.readSeconds, 0)
    const sessionViews = content.reduce((n, r) => n + r.sessionViews, 0)
    return {
      figures: {
        pageviews: views,
        quality: views > 0 ? content.reduce((n, r) => n + r.qualityViews, 0) / views : null,
        uniques: content.reduce((n, r) => n + r.uniques, 0),
        avgEngaged: views > 0 ? read / views : null,
        // The stories' own views in a visit (PostHog's days: Chartbeat's have none), and those followed by another page view.
        recirculation: sessionViews > 0 ? content.reduce((n, r) => n + r.recirculated, 0) / sessionViews : null,
        readingMinutes: read / 60,
      },
      uniquesSummed: true,
    }
  }
  const total = rows.site.find((r) => r.dimension === 'total')
  const views = total?.views ?? 0
  return {
    figures: {
      pageviews: views,
      quality: views > 0 ? (total?.qualityViews ?? 0) / views : null,
      uniques: uniques ? uniques.value : (total?.uniques ?? 0),
      avgEngaged: views > 0 ? (total?.readSeconds ?? 0) / views : null,
      recirculation: views > 0 ? (total?.recirculated ?? 0) / views : null,
      readingMinutes: (total?.readSeconds ?? 0) / 60,
    },
    uniquesSummed: uniques ? uniques.summed : true,
  }
}

export interface Tile {
  key: TileKey
  label: string
  value: string
  /** The change against the comparison, as words ("34%"), with its direction; null when there is nothing fair to compare. */
  change: { text: string; direction: 'up' | 'down' | 'same' } | null
  note: string | null
}

const COUNT_TILES: TileKey[] = ['pageviews', 'uniques']

function tileValue(key: TileKey, v: number | null): string {
  if (v === null) return '—'
  if (key === 'quality' || key === 'recirculation') return `${Math.round(v * 100)}%`
  if (key === 'avgEngaged') return fmtDuration(v)
  if (COUNT_TILES.includes(key)) return countLabel(v)
  return fmtNumber(v)
}

/** The change from `before` to `now`, in percent; none when either is missing or the base is a small number. */
export function changeOf(now: number | null, before: number | null): Tile['change'] {
  if (now === null || before === null || !(before > 0)) return null
  const pct = Math.round(((now - before) / before) * 100)
  return { text: `${Math.abs(pct)}%`, direction: pct > 0 ? 'up' : pct < 0 ? 'down' : 'same' }
}

export function tilesOf(now: Figures, before: Figures | null, opts: { uniquesSummed: boolean; beforeViews: number | null }): Tile[] {
  const keys: TileKey[] = ['pageviews', 'quality', 'uniques', 'avgEngaged', 'recirculation', 'readingMinutes']
  // A comparison with a period of fewer than 10 views says nothing.
  const fair = before !== null && (opts.beforeViews ?? 0) >= SHOW_MIN_COUNT
  return keys.map((key) => ({
    key,
    label: TILE_LABEL[key],
    value: tileValue(key, now[key]),
    change: fair ? changeOf(now[key], before![key]) : null,
    note: key === 'uniques' && opts.uniquesSummed ? 'Sum of daily uniques' : null,
  }))
}

// ── Merging ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const NUMERIC_CONTENT = ['views', 'uniques', 'qualityViews', 'attentionViews', 'readSeconds', 'listenSeconds', 'watchSeconds', 'scrollPctSum', 'engagedReads', 'audioStarts', 'audioCompletes', 'videoStarts', 'videoCompletes', 'appealsSeen', 'appealsClicked', 'supportSessions', 'sessionViews', 'recirculated'] as const
const NUMERIC_SITE = ['views', 'uniques', 'sessions', 'recirculated', 'qualityViews', 'readSeconds', 'listenSeconds', 'watchSeconds'] as const
const NUMERIC_PAGE = ['views', 'uniques', 'qualityViews', 'attentionViews', 'readSeconds', 'scrollPctSum', 'supportSessions', 'appealsSeen', 'appealsClicked'] as const

/**
 * A filter's referring sites as the Referrers tab reads them: its stories' `referrer` visit rows summed by site. They count views, quality
 * views and browsers (a sum of daily uniques), not visits.
 */
export function referrerRowsOf(visits: readonly ContentVisitRow[]): SiteDayRow[] {
  const out = new Map<string, SiteDayRow>()
  for (const r of visits) {
    if (r.dimension !== 'referrer') continue
    const o = out.get(r.value) ?? { dimension: 'referrer', value: r.value, views: 0, uniques: 0, sessions: 0, recirculated: 0, qualityViews: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0 }
    o.views += r.views
    o.uniques += r.uniques
    o.qualityViews += r.qualityViews
    o.readSeconds += r.readSeconds
    o.listenSeconds += r.listenSeconds
    o.watchSeconds += r.watchSeconds
    out.set(r.value, o)
  }
  return [...out.values()]
}

/** Two sets of rows as one (the stored days and today's live figures). */
export function mergeRows(a: RangeRows, b: RangeRows): RangeRows {
  const content = new Map<string, ContentDayRow>()
  for (const r of [...a.content, ...b.content]) {
    const k = keyOf(r)
    const into = content.get(k)
    if (!into) content.set(k, { ...r })
    else for (const f of NUMERIC_CONTENT) into[f] += r[f]
  }
  const site = new Map<string, SiteDayRow>()
  for (const r of [...a.site, ...b.site]) {
    const k = `${r.dimension}:${r.value}`
    const into = site.get(k)
    if (!into) site.set(k, { ...r })
    else for (const f of NUMERIC_SITE) into[f] += r[f]
  }
  const pages = new Map<string, PageDayRow>()
  for (const r of [...a.pages, ...b.pages]) {
    const k = `${pageKeyOf(r)}|${r.dimension}|${r.value}`
    const into = pages.get(k)
    if (!into) pages.set(k, { ...r })
    else for (const f of NUMERIC_PAGE) into[f] += r[f]
  }
  return {
    content: [...content.values()],
    site: [...site.values()],
    pages: [...pages.values()],
    series: [...a.series, ...b.series],
    hasChartbeat: a.hasChartbeat || b.hasChartbeat,
    daysWithData: a.daysWithData + b.daysWithData,
  }
}

export const emptyRows = (): RangeRows => ({ content: [], site: [], pages: [], series: [], hasChartbeat: false, daysWithData: 0 })

/** One shaped day (today, live) as range rows, its chart points under its own day. Only the pages' total rows are kept. */
export function rowsOfDay(day: string, content: ContentDayRow[], site: SiteDayRow[], pages: readonly PageDayRow[] = []): RangeRows {
  return {
    content,
    site,
    pages: pages.filter((p) => p.dimension === 'total'),
    series: site
      .filter((r) => r.dimension === 'total' || r.dimension === 'source' || r.dimension === 'format')
      .map((r) => ({ bucket: day, dimension: r.dimension as SeriesPoint['dimension'], value: r.value, readSeconds: r.readSeconds, listenSeconds: r.listenSeconds, watchSeconds: r.watchSeconds })),
    hasChartbeat: false,
    daysWithData: 1,
  }
}

// ── Breakdowns ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface BreakdownRow {
  value: string
  label: string
  share: number
}
export interface Breakdown {
  key: 'frequency' | 'source' | 'region' | 'device' | 'length' | 'format'
  title: string
  rows: BreakdownRow[]
  /** Why there are no rows (a site-wide breakdown under a filter, or no data). */
  empty: string | null
}

export const LABELS: Record<string, Record<string, string>> = {
  frequency: { new: 'New', returning: 'Returning', loyal: 'Loyal' },
  source: { internal: 'Internal', search: 'Search', social: 'Social', ai: 'AI', direct: 'Direct', email: 'Email', links: 'Links' },
  region: { pensacola: 'Pensacola area', okaloosa: 'Okaloosa', florida: 'Rest of Florida', out: 'Out of state', unknown: 'Unknown' },
  device: { desktop: 'Desktop', mobile: 'Mobile', tablet: 'Tablet', unknown: 'Unknown' },
  length: { short: 'Short', medium: 'Medium', long: 'Long', very_long: 'Very long' },
  format: { read: 'Reading', listen: 'Listening', watch: 'Watching' },
}
const ORDER: Record<string, string[]> = {
  frequency: ['new', 'returning', 'loyal'],
  source: ['internal', 'search', 'social', 'ai', 'direct', 'email', 'links'],
  region: ['pensacola', 'okaloosa', 'florida', 'out', 'unknown'],
  device: ['desktop', 'mobile', 'tablet', 'unknown'],
  length: ['short', 'medium', 'long', 'very_long'],
  format: ['read', 'listen', 'watch'],
}
const TITLES: Record<Breakdown['key'], string> = {
  frequency: 'How often they visit',
  source: 'Where they came from',
  region: 'Where they are',
  device: 'Device',
  length: 'Story length',
  format: 'Format',
}

function shares(key: Breakdown['key'], counts: Map<string, number>, keepZero: string[] = []): BreakdownRow[] {
  const total = [...counts.values()].reduce((a, b) => a + b, 0)
  if (!(total > 0)) return []
  return ORDER[key]!.filter((v) => (counts.get(v) ?? 0) > 0 || keepZero.includes(v)).map((v) => ({
    value: v,
    label: LABELS[key]![v] ?? v,
    share: (counts.get(v) ?? 0) / total,
  }))
}

/**
 * Breakdowns by visitor frequency, source, region and device (share of page views), story length (share of story views) and format (share of
 * attention). Under a filter the first four are the filtered stories' own, from `visits` (their visit rows summed over the range).
 */
export function breakdownsOf(
  rows: RangeRows,
  content: readonly ContentDayRow[],
  filter: ContentFilter,
  lengthOf: (r: ContentDayRow) => string | null,
  visits: readonly ContentVisitRow[] = [],
): Breakdown[] {
  const filtered = isFiltered(filter)
  const site = (dimension: string, fold: (v: string) => string = (v) => v) => {
    const m = new Map<string, number>()
    for (const r of filtered ? visits : rows.site) if (r.dimension === dimension) m.set(fold(r.value), (m.get(fold(r.value)) ?? 0) + r.views)
    return m
  }
  const byVisit = (key: 'frequency' | 'source' | 'region' | 'device', fold?: (v: string) => string): Breakdown => {
    const r = shares(key, site(key, fold), key === 'device' ? ['tablet'] : [])
    return { key, title: TITLES[key], rows: r, empty: r.length ? null : filtered ? 'No visits to these stories in this range.' : 'No visits in this range.' }
  }
  // Story length: the stored breakdown site-wide; under a filter, from the filtered stories' own lengths.
  const lengths = new Map<string, number>()
  if (!filtered) for (const r of rows.site) if (r.dimension === 'length') lengths.set(r.value, (lengths.get(r.value) ?? 0) + r.views)
  if (filtered)
    for (const r of content) {
      const l = lengthOf(r)
      if (l && l !== 'none') lengths.set(l, (lengths.get(l) ?? 0) + r.views)
    }
  lengths.delete('none')
  const a = attentionOf(rows, content, filter)
  const formats = new Map([
    ['read', a.readSeconds],
    ['listen', a.listenSeconds],
    ['watch', a.watchSeconds],
  ])
  const lengthRows = shares('length', lengths)
  const formatRows = shares('format', formats, ['read', 'listen', 'watch'])
  return [
    byVisit('frequency'),
    byVisit('source'),
    byVisit('region', (v) => (v === 'us' || v === 'world' ? 'out' : v)),
    byVisit('device'),
    { key: 'length', title: TITLES.length, rows: lengthRows, empty: lengthRows.length ? null : 'No story views in this range.' },
    { key: 'format', title: TITLES.format, rows: formatRows, empty: a.seconds > 0 ? null : 'No attention recorded in this range.' },
  ]
}

// ── Chart ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export type ChartBy = 'source' | 'format'
export const CHART_SERIES: Record<ChartBy, { value: string; label: string }[]> = {
  source: [
    { value: 'internal', label: 'Internal' },
    { value: 'search', label: 'Search' },
    { value: 'social', label: 'Social' },
    { value: 'direct', label: 'Direct' },
    { value: 'email', label: 'Email' },
    { value: 'links', label: 'Links and AI' },
  ],
  format: [
    { value: 'read', label: 'Reading' },
    { value: 'listen', label: 'Listening' },
    { value: 'watch', label: 'Watching' },
  ],
}

export interface Chart {
  by: ChartBy
  grain: Grain
  buckets: { key: string; label: string; values: number[]; total: number }[]
  series: { value: string; label: string }[]
  max: number
}

/** Engaged minutes per bucket, stacked by source or by format: the site's, or under a filter the stories' own (`load.ts` puts them in `rows.series`). */
export function chartOf(rows: RangeRows, from: string, to: string, grain: Grain, by: ChartBy): Chart {
  const series = CHART_SERIES[by]
  const buckets = bucketsOf(from, to, grain)
  const index = new Map(buckets.map((b, i) => [b.key, i]))
  const values = buckets.map(() => series.map(() => 0))
  for (const p of rows.series) {
    const i = index.get(grain === 'hour' ? p.bucket : bucketOf(p.bucket, grain))
    if (i === undefined) continue
    if (by === 'format' && p.dimension === 'total') {
      values[i]![0]! += p.readSeconds
      values[i]![1]! += p.listenSeconds
      values[i]![2]! += p.watchSeconds
    } else if (by === 'source' && p.dimension === 'source') {
      const v = p.value === 'ai' ? 'links' : p.value
      const j = series.findIndex((s) => s.value === v)
      if (j >= 0) values[i]![j]! += p.readSeconds + p.listenSeconds + p.watchSeconds
    }
  }
  const out = buckets.map((b, i) => {
    const mins = values[i]!.map((s) => s / 60)
    return { key: b.key, label: b.label, values: mins, total: mins.reduce((x, y) => x + y, 0) }
  })
  return { by, grain, buckets: out, series, max: Math.max(0, ...out.map((b) => b.total)) }
}

/** A round top for the chart's scale and its gridlines (0, a quarter, …). */
export function niceScale(max: number): { top: number; ticks: number[] } {
  if (!(max > 0)) return { top: 4, ticks: [0, 1, 2, 3, 4] }
  const rough = max / 4
  const mag = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= rough) ?? 10 * mag
  return { top: step * 4, ticks: [0, step, step * 2, step * 3, step * 4] }
}

// ── The table ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const TABS = ['stories', 'sections', 'authors', 'topics', 'referrers'] as const
export type Tab = (typeof TABS)[number]
export const TAB_LABEL: Record<Tab, string> = { stories: 'Stories', sections: 'Sections', authors: 'Authors', topics: 'Topics', referrers: 'Referrers' }

export const FORMAT_FILTERS = ['all', 'read', 'listen', 'watch'] as const
export type FormatFilter = (typeof FORMAT_FILTERS)[number]
export const FORMAT_FILTER_LABEL: Record<FormatFilter, string> = { all: 'All', read: 'Read', listen: 'Listen', watch: 'Watch' }

export type Flag =
  | 'Strong engagement'
  | 'Low engagement'
  | 'Shallow scroll'
  | 'Few finish'
  | 'High social'
  | 'Low social'
  | 'High search'
  | 'Low search'
  | 'High mobile'
  | 'Low mobile'

export interface TableRow {
  key: string
  title: string
  href: string | null
  adminHref: string | null
  /** The kind of row, as a chip: Read, Listen, Watch, Show, or Page for a page that is not content; for a group, null. */
  chip: 'Read' | 'Listen' | 'Watch' | 'Show' | 'Page' | null
  meta: string | null
  attention: Attention
  views: number
  qualityViews: number
  uniques: number
  /** Reading seconds per view. */
  avgEngaged: number | null
  completion: string | null
  flags: Flag[]
  /** Referrers only: visits. */
  visits?: number
}

/** The reading seconds per view across the rows: the baseline a row's engagement flag is measured against. */
export function baselineOf(content: readonly ContentDayRow[]): number | null {
  const views = content.reduce((n, r) => n + r.views, 0)
  return views > 0 ? content.reduce((n, r) => n + r.readSeconds, 0) / views : null
}

/** One piece of content's (or the whole site's) views by the share flags' measures, from the visit rows. */
export interface VisitMix {
  /** Page views with a known source (all of them), and those from social networks and from search. */
  views: number
  social: number
  search: number
  /** Page views with a device (all of them), and those on a phone. */
  deviceViews: number
  mobile: number
}

const emptyMix = (): VisitMix => ({ views: 0, social: 0, search: 0, deviceViews: 0, mobile: 0 })

/**
 * Each piece of content's and each page's mix from its visit rows (`source` and `device`), and the site's: every piece of content's and every
 * page's together.
 */
export function mixOf(visits: readonly ContentVisitRow[], pageVisits: readonly PageDayRow[] = []): { byContent: Map<string, VisitMix>; site: VisitMix } {
  const byContent = new Map<string, VisitMix>()
  const site = emptyMix()
  const rows: { key: string; dimension: string; value: string; views: number }[] = [
    ...visits.map((r) => ({ key: keyOf(r), dimension: r.dimension, value: r.value, views: r.views })),
    ...pageVisits.map((r) => ({ key: pageKeyOf(r), dimension: r.dimension, value: r.value, views: r.views })),
  ]
  for (const r of rows) {
    if (r.dimension !== 'source' && r.dimension !== 'device') continue
    const k = r.key
    const m = byContent.get(k) ?? emptyMix()
    for (const into of [m, site]) {
      if (r.dimension === 'source') {
        into.views += r.views
        if (r.value === 'social') into.social += r.views
        if (r.value === 'search') into.search += r.views
      } else {
        into.deviceViews += r.views
        if (r.value === 'mobile') into.mobile += r.views
      }
    }
    byContent.set(k, m)
  }
  return { byContent, site }
}

const SHARE_FLAGS: { part: 'social' | 'search' | 'mobile'; whole: 'views' | 'deviceViews'; high: Flag; low: Flag }[] = [
  { part: 'social', whole: 'views', high: 'High social', low: 'Low social' },
  { part: 'search', whole: 'views', high: 'High search', low: 'Low search' },
  { part: 'mobile', whole: 'deviceViews', high: 'High mobile', low: 'Low mobile' },
]

/**
 * Social, search and mobile against the site's share in the same range: high at 1.5 times it, low at half. Each needs 25 of the item's views
 * with a source (or device), and 10 views behind the difference (high: 10 from social; low: the site's share of its views is at least 10), so
 * a story with 30 views is never "Low social" because the site's 3% would have been one view.
 */
export function shareFlagsOf(mix: VisitMix | undefined, site: VisitMix | null): Flag[] {
  if (!mix || !site) return []
  const out: Flag[] = []
  for (const f of SHARE_FLAGS) {
    const whole = mix[f.whole]
    if (!flagsAllowed(whole) || !(site[f.whole] > 0)) continue
    const siteShare = site[f.part] / site[f.whole]
    if (!(siteShare > 0)) continue
    const share = mix[f.part] / whole
    if (share >= siteShare * FLAG_HIGH_MULTIPLE && showsCount(mix[f.part])) out.push(f.high)
    else if (share <= siteShare * FLAG_LOW_MULTIPLE && showsCount(siteShare * whole)) out.push(f.low)
  }
  return out
}

/** Flags compare an item with the range's average and appear only with 25 or more views. */
export function flagsOf(r: Pick<ContentDayRow, 'views' | 'readSeconds' | 'attentionViews' | 'scrollPctSum' | 'audioStarts' | 'audioCompletes'>, baseline: number | null, isText: boolean): Flag[] {
  if (!flagsAllowed(r.views)) return []
  const out: Flag[] = []
  const avg = r.readSeconds / r.views
  if (baseline && isText) {
    if (avg >= baseline * FLAG_HIGH_MULTIPLE) out.push('Strong engagement')
    else if (avg <= baseline * FLAG_LOW_MULTIPLE) out.push('Low engagement')
  }
  if (isText && flagsAllowed(r.attentionViews) && r.scrollPctSum / r.attentionViews < 25) out.push('Shallow scroll')
  if (flagsAllowed(r.audioStarts) && r.audioCompletes / r.audioStarts < 0.2) out.push('Few finish')
  return out
}

/** "58% heard" or "64% watched" when at least 10 plays started; null otherwise. */
export function completionOf(r: Pick<ContentDayRow, 'audioStarts' | 'audioCompletes' | 'videoStarts' | 'videoCompletes'>): string | null {
  const parts: string[] = []
  if (r.audioStarts >= SHOW_MIN_COUNT) parts.push(`${Math.round((r.audioCompletes / r.audioStarts) * 100)}% heard`)
  if (r.videoStarts >= SHOW_MIN_COUNT) parts.push(`${Math.round((r.videoCompletes / r.videoStarts) * 100)}% watched`)
  return parts.length ? parts.join(', ') : null
}

export const chipOf = (i: ContentInfo | undefined): TableRow['chip'] => {
  if (!i) return null
  if (i.kind === 'show') return 'Show'
  if (i.kind === 'clip' || i.format === 'video') return 'Watch'
  if (i.kind === 'episode' || i.format === 'audio') return 'Listen'
  return 'Read'
}

const blank = (): ContentDayRow => ({
  contentType: 'post', contentId: 0, views: 0, uniques: 0, qualityViews: 0, attentionViews: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0,
  scrollPctSum: 0, engagedReads: 0, audioStarts: 0, audioCompletes: 0, videoStarts: 0, videoCompletes: 0, appealsSeen: 0, appealsClicked: 0, supportSessions: 0, sessionViews: 0, recirculated: 0,
})

function add(into: ContentDayRow, r: ContentDayRow): void {
  for (const k of Object.keys(into) as (keyof ContentDayRow)[]) {
    if (k === 'contentType' || k === 'contentId') continue
    ;(into[k] as number) += r[k] as number
  }
}

const rowOf = (key: string, r: ContentDayRow, extra: Omit<TableRow, 'key' | 'attention' | 'views' | 'qualityViews' | 'uniques' | 'avgEngaged' | 'completion'>): TableRow => ({
  key,
  ...extra,
  attention: sumOf([r]),
  views: r.views,
  qualityViews: r.qualityViews,
  uniques: r.uniques,
  avgEngaged: r.views > 0 ? r.readSeconds / r.views : null,
  completion: completionOf(r),
})

const matchesFormat = (a: Attention, f: FormatFilter) => f === 'all' || (f === 'read' ? a.readSeconds : f === 'listen' ? a.listenSeconds : a.watchSeconds) > 0
const sortKey = (a: Attention, f: FormatFilter) => (f === 'all' ? a.seconds : f === 'read' ? a.readSeconds : f === 'listen' ? a.listenSeconds : a.watchSeconds)

export function metaOf(i: ContentInfo | undefined, dayLabel: (d: string) => string): string | null {
  if (!i) return null
  const bits = [i.authors.map((a) => a.name).join(', '), i.publishedDay ? dayLabel(i.publishedDay) : '']
  if (i.kind === 'show') bits.unshift('Show page')
  if (i.kind === 'clip') bits.unshift('Short video')
  return bits.filter(Boolean).join(' · ') || null
}

/** The table's rows for a tab, sorted by attention (or the chosen bucket), every row (the screen shows the first ones, the CSV all). */
export function tableOf(
  tab: Tab,
  format: FormatFilter,
  content: readonly ContentDayRow[],
  site: readonly SiteDayRow[],
  info: ReadonlyMap<ContentKey, ContentInfo>,
  dayLabel: (d: string) => string,
  /** The share flags' inputs: each item's mix and the site's (`mixOf`). */
  mix: { byContent: ReadonlyMap<string, VisitMix>; site: VisitMix | null } | null = null,
  /** Pages that are not content, for the Stories tab (never under a filter): their total rows and what their records say. */
  pages: { rows: readonly PageDayRow[]; info: ReadonlyMap<PageKey, PageInfo> } | null = null,
): TableRow[] {
  const baseline = baselineOf(content)
  let rows: TableRow[]
  if (tab === 'referrers') {
    rows = site
      .filter((r) => r.dimension === 'referrer')
      .map((r) => ({
        key: `referrer:${r.value}`,
        title: r.value === 'other' ? 'Other sites' : r.value,
        href: null,
        adminHref: null,
        chip: null,
        meta: null,
        attention: sumOf([r]),
        views: r.views,
        qualityViews: r.qualityViews,
        uniques: r.uniques,
        avgEngaged: r.views > 0 ? r.readSeconds / r.views : null,
        completion: null,
        flags: [],
        // The site's rows count visits; a filter's rows are its stories' views from each site, with no visit count.
        visits: r.sessions > 0 ? r.sessions : undefined,
      }))
  } else if (tab === 'stories') {
    rows = content.map((r) => {
      const i = info.get(keyOf(r))
      const chip = chipOf(i)
      return rowOf(keyOf(r), r, {
        title: i?.title || `Unnamed ${r.contentType} ${r.contentId}`,
        href: i?.href ?? null,
        adminHref: i?.adminHref ?? null,
        chip,
        meta: metaOf(i, dayLabel),
        flags: [...flagsOf(r, baseline, chip === 'Read'), ...shareFlagsOf(mix?.byContent.get(keyOf(r)), mix?.site ?? null)],
      })
    })
    for (const p of pages?.rows ?? []) {
      if (p.dimension !== 'total') continue
      const key = pageKeyOf(p)
      const i = pages?.info.get(key)
      // Engagement against the same baseline as the stories; no scroll flag (a home page is left by a click, not read to the end).
      const engagement = flagsOf({ views: p.views, readSeconds: p.readSeconds, attentionViews: 0, scrollPctSum: 0, audioStarts: 0, audioCompletes: 0 }, baseline, true)
      rows.push(pageRowOf(p, i, [...engagement, ...shareFlagsOf(mix?.byContent.get(key), mix?.site ?? null)]))
    }
  } else {
    const groups = new Map<string, { title: string; row: ContentDayRow; adminHref: string | null }>()
    for (const r of content) {
      const i = info.get(keyOf(r))
      if (!i) continue
      const of: { id: number; title: string; adminHref: string }[] =
        tab === 'sections'
          ? i.section
            ? [{ id: i.section.id, title: i.section.title, adminHref: `/admin/collections/sections/${i.section.id}` }]
            : []
          : tab === 'authors'
            ? i.authors.map((a) => ({ id: a.id, title: a.name, adminHref: `/admin/collections/contributors/${a.id}` }))
            : i.topics.map((t) => ({ id: t.id, title: t.title, adminHref: `/admin/collections/categories/${t.id}` }))
      // A story with two authors counts for each of them.
      for (const g of of) {
        const k = `${tab}:${g.id}`
        const entry = groups.get(k) ?? { title: g.title, row: blank(), adminHref: g.adminHref }
        add(entry.row, r)
        groups.set(k, entry)
      }
    }
    rows = [...groups.entries()].map(([k, g]) => rowOf(k, g.row, { title: g.title, href: null, adminHref: g.adminHref, chip: null, meta: null, flags: [] }))
  }
  return rows.filter((r) => matchesFormat(r.attention, format)).sort((a, b) => sortKey(b.attention, format) - sortKey(a.attention, format) || b.views - a.views || a.title.localeCompare(b.title))
}

/** A page's row in the Stories table: reading only, its kind of page as its meta, marked "Page". */
export function pageRowOf(p: PageDayRow, i: PageInfo | undefined, flags: Flag[] = []): TableRow {
  return {
    key: pageKeyOf(p),
    title: i?.title || `Unnamed page (${p.pageKind} ${p.pageId})`,
    href: i?.href ?? null,
    adminHref: i?.adminHref ?? null,
    chip: 'Page',
    meta: i?.label ?? null,
    attention: { seconds: p.readSeconds, readSeconds: p.readSeconds, listenSeconds: 0, watchSeconds: 0 },
    views: p.views,
    qualityViews: p.qualityViews,
    uniques: p.uniques,
    avgEngaged: p.views > 0 ? p.readSeconds / p.views : null,
    completion: null,
    flags,
  }
}

/** A count as the screen shows it: "fewer than 10" under 10. */
export const shownCount = (n: number): string => countLabel(n)

// ── CSV ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const csvCell = (v: string): string => {
  // A cell a spreadsheet would read as a formula is written as text.
  const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

/** The table as CSV, with the range and the definitions under it. Counts under 10 read "fewer than 10", as on the screen. */
export function tableCsv(tab: Tab, rows: readonly TableRow[], heading: string): string {
  const head = [TAB_LABEL[tab].replace(/s$/, ''), 'Attention minutes', 'Reading minutes', 'Listening minutes', 'Watching minutes', 'Views', 'Quality views', 'Uniques (sum of days)', 'Avg. engaged time', 'Completion', 'Flags', 'Address']
  const lines = [head.map(csvCell).join(',')]
  for (const r of rows) {
    lines.push(
      [
        r.title,
        String(minutes(r.attention.seconds)),
        String(minutes(r.attention.readSeconds)),
        String(minutes(r.attention.listenSeconds)),
        String(minutes(r.attention.watchSeconds)),
        shownCount(r.views),
        tab === 'referrers' && r.visits !== undefined ? '' : shownCount(r.qualityViews),
        shownCount(r.uniques),
        r.avgEngaged === null ? '' : fmtDuration(r.avgEngaged),
        r.completion ?? '',
        r.flags.join('; '),
        r.href ?? '',
      ]
        .map(csvCell)
        .join(','),
    )
  }
  lines.push('', csvCell(heading), csvCell(NOTE))
  return lines.join('\r\n') + '\r\n'
}

/** The screen's footnote, also printed under the CSV. */
export const NOTE =
  'Attention minutes count each active second once: video playing first, then audio playing, then reading with the page in view and the reader active. ' +
  'Audio and video are credited to what is playing, wherever the reader is on the site. Reading minutes and average engaged time are reading only, to compare with Chartbeat. ' +
  'A quality view has at least 15 engaged seconds. Flags compare an item with the range’s average (engagement) or the site’s share (social, search, mobile: high at 1.5 times, low at half) and appear only with 25 or more views. ' +
  'Uniques for a story, section, author or topic over several days are the sum of its daily uniques. Counts only visitors who did not decline analytics.'
