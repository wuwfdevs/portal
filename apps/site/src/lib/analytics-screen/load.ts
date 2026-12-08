// Server only: it reads the database and PostHog's key. (No `server-only` marker, so its callers can be tested with it mocked; it imports the
// Payload config, which no browser bundle can.)

import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload, type Payload } from 'payload'

import { lengthOf } from '@/lib/analytics-rollup/classify'
import { addDays, isDay, stationDayOf } from '@/lib/analytics-rollup/days'
import { SURGE_WINDOW_DAYS } from '@/lib/analytics-rollup/thresholds'
import { deploymentEnvironment, rangeUniquesQuery, rollupQueries, ROLLUP_ENVIRONMENTS, type RollupEnvironment } from '@/lib/analytics-rollup/queries'
import { loadContentMeta, postIdsOf, runRollupQueries } from '@/lib/analytics-rollup/run'
import { shapeDay, VISIT_DIMENSIONS, type ContentDayRow, type ContentMeta, type ContentVisitRow, type PageDayRow, type SupportDayRow } from '@/lib/analytics-rollup/shape'
import { earliestDay, formClicksBefore, readContentVisits, readPages, readPostSeries, readRange, readSupportDay, readSupportRange, type SupportDay } from '@/lib/analytics-rollup/store'
import { episodesHref } from '@/lib/shows/episodes-route'
import { listHref } from '@/lib/lists/route'
import { retentionDays, uniquesPlan } from '@/lib/analytics-rollup/uniques'
import { posthogProjectUrl, posthogReadConfig, runHogQL, type PostHogReadConfig } from '@/lib/audience-report/posthog-api'

import { hourlyQuery, HOURLY_MAX_IDS, shapeHourly } from './queries'
import {
  rateGroupsOf,
  supportChartOf,
  supportTableOf,
  supportTilesOf,
  surgeDaysOf,
  surgePanelOf,
  SUPPORT_MEASURES,
  totalsOf,
  weekdayUsualOf,
  withSurge,
  type RateGroup,
  type SupportChart,
  type SupportMeasure,
  type SupportRow,
  type SupportTile,
  type SurgePanel,
} from './support'
import { dayLabel, parseRange, type ScreenRange } from './range'
import {
  attentionOf,
  breakdownsOf,
  chartOf,
  emptyRows,
  filterContent,
  figuresOf,
  FORMAT_FILTERS,
  isFiltered,
  keyOf,
  mergeRows,
  mixOf,
  pageKeyOf,
  referrerRowsOf,
  rowsOfDay,
  TABS,
  tableOf,
  tilesOf,
  type Attention,
  type Breakdown,
  type Chart,
  type ChartBy,
  type ContentFilter,
  type ContentInfo,
  type ContentKey,
  type FormatFilter,
  type PageInfo,
  type PageKey,
  type RangeRows,
  type SeriesPoint,
  type Tab,
  type TableRow,
  type Tile,
  type Uniques,
} from './report'

/**
 * The Content screen's data (`components/admin/Analytics`). Past days come from the daily tables (`lib/analytics-rollup/store.ts`); today has
 * no row until tonight's rollup, so it is asked from PostHog with the rollup's own queries and shaped the same way, behind a five-minute
 * shared cache; a one-day range's chart is asked by hour. Names, sections, authors and topics are joined from Payload by id. Every part that
 * reads PostHog can fail on its own: the screen says which, and shows the rest.
 */

/** How long today's figures are kept: the screen is not real time (real time is out of scope), and PostHog's API is rate-limited. */
export const TODAY_CACHE_SECONDS = 5 * 60
const PAST_CACHE_SECONDS = 60 * 60

const pick = <T extends string>(value: unknown, list: readonly T[], fallback: T): T => (typeof value === 'string' && (list as readonly string[]).includes(value) ? (value as T) : fallback)
const idParam = (value: unknown): number | null => (typeof value === 'string' && /^[1-9]\d{0,9}$/.test(value) ? Number(value) : null)

/** Which data a screen shows: the public site's or staging's. A deployment shows its own unless asked (`?env=`). */
export function environmentOf(value: unknown): RollupEnvironment {
  return pick(value, ROLLUP_ENVIRONMENTS, deploymentEnvironment())
}

export interface ScreenChoices {
  environment: RollupEnvironment
  range: ScreenRange
  filter: ContentFilter
  tab: Tab
  format: FormatFilter
  by: ChartBy
}

/** Everything the address may say, checked. `today` and `earliest` are the station's today and the first day the tables hold. */
export function choicesOf(params: Record<string, unknown>, today: string, earliest: string | null): ScreenChoices {
  const range = parseRange(params, today, earliest)
  const filter = { section: idParam(params.section), author: idParam(params.author) }
  return {
    environment: environmentOf(params.env),
    range,
    filter,
    tab: pick(params.tab, TABS, 'stories'),
    format: pick(params.format, FORMAT_FILTERS, 'all'),
    by: pick(params.by, ['source', 'format'] as const, 'source'),
  }
}

// ── PostHog, cached ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const cached = <T>(key: string[], seconds: number, fn: () => Promise<T>) => unstable_cache(fn, ['analytics-screen', ...key], { revalidate: seconds, tags: ['analytics-screen'] })()

/** Today's rows, live: the rollup's queries for today, shaped as the rollup would store them. */
async function todayRows(
  config: PostHogReadConfig,
  environment: RollupEnvironment,
  today: string,
): Promise<{ rows: RangeRows; support: SupportDayRow[]; visits: ContentVisitRow[]; pages: PageDayRow[]; meta: [string, ContentMeta][] }> {
  // The key names what the entry holds: an entry from before the page rows (`today-3`) is never read as one with them.
  return cached(['today-4', config.projectId, environment, today], TODAY_CACHE_SECONDS, async () => {
    const results = await runRollupQueries(config, rollupQueries(today, environment))
    const payload = await getPayload({ config: configPromise })
    const meta = await loadContentMeta(payload, postIdsOf(results))
    const shaped = shapeDay(results, meta)
    return { rows: rowsOfDay(today, shaped.content, shaped.site, shaped.pages), support: shaped.support, visits: shaped.visits, pages: shaped.pages, meta: [...meta.entries()] }
  })
}

async function hourlyRows(config: PostHogReadConfig, environment: RollupEnvironment, day: string, today: string, postIds: number[] | null): Promise<RangeRows['series']> {
  const key = postIds ? postIds.slice(0, HOURLY_MAX_IDS).join('.') : 'all'
  return cached(['hourly', config.projectId, environment, day, key], day === today ? TODAY_CACHE_SECONDS : PAST_CACHE_SECONDS, async () =>
    shapeHourly(await runHogQL(config, hourlyQuery(day, environment, postIds))),
  )
}

async function rangeUniques(config: PostHogReadConfig, environment: RollupEnvironment, from: string, to: string, today: string): Promise<number> {
  return cached(['uniques', config.projectId, environment, from, to], to >= today ? TODAY_CACHE_SECONDS : PAST_CACHE_SECONDS, async () => {
    const rows = await runHogQL(config, rangeUniquesQuery(from, to, environment))
    const n = Number(rows[0]?.[0])
    return Number.isFinite(n) ? n : 0
  })
}

// ── Rows for a range ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

type Failure = 'today' | 'hourly' | 'uniques' | 'names'

async function rowsFor(
  payload: Payload,
  config: PostHogReadConfig | null,
  environment: RollupEnvironment,
  from: string,
  to: string,
  today: string,
  failed: Set<Failure>,
  meta: Map<string, ContentMeta>,
  live?: { content: ContentDayRow[]; visits: ContentVisitRow[]; pages: PageDayRow[] },
): Promise<RangeRows> {
  const yesterday = addDays(today, -1)
  const end = to < today ? to : yesterday
  let rows: RangeRows =
    from <= yesterday ? { ...(await readRange(payload, environment, from, end)), pages: await readPages(payload, environment, from, end, ['total']) } : emptyRows()
  if (to >= today) {
    if (!config) failed.add('today')
    else
      try {
        const t = await todayRows(config, environment, today)
        rows = mergeRows(rows, t.rows)
        live?.content.push(...t.rows.content)
        live?.visits.push(...t.visits)
        live?.pages.push(...t.pages)
        for (const [k, m] of t.meta) meta.set(k, m)
      } catch (e) {
        // Which query failed and PostHog's status (`runRollupQueries`), for the runtime logs; the screen names only the part.
        console.error(`Analytics: today's figures from PostHog failed: ${e instanceof Error ? e.message : 'unknown error'}`)
        failed.add('today')
      }
  }
  return rows
}

// ── Names ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

const relId = (v: unknown): number | null => (typeof v === 'number' ? v : v && typeof v === 'object' && typeof (v as { id?: unknown }).id === 'number' ? (v as { id: number }).id : null)
const ids = (v: unknown): number[] => (Array.isArray(v) ? v.map(relId).filter((x): x is number => x !== null) : [])

async function titles(payload: Payload, collection: 'sections' | 'contributors' | 'categories', list: number[], field: 'title' | 'name'): Promise<Map<number, string>> {
  const out = new Map<number, string>()
  if (!list.length) return out
  const found = await payload.find({ collection, depth: 0, limit: list.length, pagination: false, overrideAccess: true, select: { [field]: true } as never, where: { id: { in: list } } })
  for (const d of found.docs as unknown as Record<string, unknown>[]) out.set(Number(d.id), String(d[field] ?? ''))
  return out
}

/** Titles, addresses, sections, authors and topics for the content in the rows. A staff screen: drafts are named too (`overrideAccess` stated). */
async function contentInfo(payload: Payload, keys: Iterable<ContentKey>): Promise<Map<ContentKey, ContentInfo>> {
  const byType = { post: [] as number[], show: [] as number[], clip: [] as number[] }
  for (const k of keys) {
    const [type, id] = k.split(':') as [keyof typeof byType, string]
    byType[type]?.push(Number(id))
  }
  const info = new Map<ContentKey, ContentInfo>()
  const posts: Record<string, unknown>[] = []
  for (let i = 0; i < byType.post.length; i += 200) {
    const found = await payload.find({
      collection: 'posts',
      depth: 0,
      limit: 200,
      pagination: false,
      overrideAccess: true,
      draft: false,
      select: { title: true, path: true, publishedAt: true, section: true, contributors: true, categories: true, format: true, production: true },
      where: { id: { in: byType.post.slice(i, i + 200) } },
    })
    posts.push(...(found.docs as unknown as Record<string, unknown>[]))
  }
  const sectionIds = [...new Set(posts.map((p) => relId(p.section)).filter((x): x is number => x !== null))]
  const authorIds = [...new Set(posts.flatMap((p) => ids(p.contributors)))]
  const topicIds = [...new Set(posts.flatMap((p) => ids(p.categories)))]
  const [sections, authors, topics] = await Promise.all([
    titles(payload, 'sections', sectionIds, 'title'),
    titles(payload, 'contributors', authorIds, 'name'),
    titles(payload, 'categories', topicIds, 'title'),
  ])
  for (const p of posts) {
    const sid = relId(p.section)
    const format = typeof p.format === 'string' ? p.format : null
    info.set(`post:${Number(p.id)}`, {
      title: String(p.title ?? ''),
      href: typeof p.path === 'string' && p.path.startsWith('/') ? p.path : null,
      adminHref: `/admin/collections/posts/${p.id}`,
      kind: relId(p.production) !== null && format === 'audio' ? 'episode' : 'story',
      format,
      publishedDay: typeof p.publishedAt === 'string' ? stationDayOf(new Date(p.publishedAt)) : null,
      section: sid !== null && sections.has(sid) ? { id: sid, title: sections.get(sid)! } : null,
      authors: ids(p.contributors).filter((a) => authors.has(a)).map((a) => ({ id: a, name: authors.get(a)! })),
      topics: ids(p.categories).filter((t) => topics.has(t)).map((t) => ({ id: t, title: topics.get(t)! })),
    })
  }
  for (const [type, collection, base] of [
    ['show', 'productions', '/shows/'],
    ['clip', 'clips', '/video/'],
  ] as const) {
    if (!byType[type].length) continue
    const found = await payload.find({ collection, depth: 0, limit: byType[type].length, pagination: false, overrideAccess: true, select: { title: true, slug: true } as never, where: { id: { in: byType[type] } } })
    for (const d of found.docs as unknown as Record<string, unknown>[]) {
      info.set(`${type}:${Number(d.id)}`, {
        title: String(d.title ?? ''),
        href: typeof d.slug === 'string' && d.slug ? `${base}${d.slug}` : null,
        adminHref: `/admin/collections/${collection}/${d.id}`,
        kind: type,
        format: null,
        publishedDay: null,
        section: null,
        authors: [],
        topics: [],
      })
    }
  }
  return info
}

const LIST_PAGE_INFO: Record<string, PageInfo> = {
  latest: { title: 'All stories', href: '/latest', adminHref: null, label: 'List page' },
  search: { title: 'Search', href: '/search', adminHref: null, label: 'Search page' },
  calendar: { title: 'Community calendar', href: '/community-calendar', adminHref: null, label: 'Calendar page' },
}
const SET_LABEL: Record<string, string> = {
  radiolive: 'Program page',
  voyager: 'Program page',
  unearthing: 'Program page',
  giving: 'Giving page',
  sponsor: 'Sponsorship page',
  listens: 'WUWF Listens page',
}

/** Titles, addresses and kinds of page for the pages in the rows. A staff screen (`overrideAccess` stated). */
async function pageInfo(payload: Payload, keys: Iterable<PageKey>): Promise<Map<PageKey, PageInfo>> {
  const byKind = new Map<string, number[]>()
  const out = new Map<PageKey, PageInfo>()
  for (const k of keys) {
    const [, kind, id] = k.split(':') as [string, string, string]
    if (kind === 'list') {
      if (LIST_PAGE_INFO[id]) out.set(k, LIST_PAGE_INFO[id]!)
      continue
    }
    if (/^\d{1,10}$/.test(id)) byKind.set(kind, [...(byKind.get(kind) ?? []), Number(id)])
  }
  const find = async (collection: 'pages' | 'sections' | 'categories' | 'contributors' | 'events' | 'productions', list: number[], select: Record<string, true>) =>
    list.length
      ? ((await payload.find({ collection, depth: 0, limit: list.length, pagination: false, overrideAccess: true, select: select as never, where: { id: { in: list } } })).docs as unknown as Record<string, unknown>[])
      : []
  const records = [...(byKind.get('home') ?? []), ...(byKind.get('page') ?? [])]
  for (const d of await find('pages', [...new Set(records)], { title: true, path: true, isHome: true, pageSet: true })) {
    const info: PageInfo = {
      title: String(d.title ?? ''),
      href: d.isHome ? '/' : typeof d.path === 'string' && d.path.startsWith('/') ? d.path : null,
      adminHref: `/admin/collections/pages/${d.id}`,
      label: d.isHome ? 'Front page' : (SET_LABEL[String(d.pageSet)] ?? 'Page'),
    }
    // A page measured as the home page that has since stopped being it (or the other way round) keeps its name under either kind.
    out.set(`page:home:${d.id}`, info)
    out.set(`page:page:${d.id}`, info)
  }
  for (const [kind, collection, field, label] of [
    ['section', 'sections', 'title', 'Section page'],
    ['topic', 'categories', 'title', 'Topic page'],
    ['person', 'contributors', 'name', 'Person page'],
  ] as const) {
    for (const d of await find(collection, byKind.get(kind) ?? [], { [field]: true, slug: true })) {
      out.set(`page:${kind}:${d.id}`, {
        title: String(d[field] ?? ''),
        href: typeof d.slug === 'string' && d.slug ? listHref(kind, d.slug, 1) : null,
        adminHref: `/admin/collections/${collection}/${d.id}`,
        label,
      })
    }
  }
  // A show's "All episodes" list (`<show>/episodes`), measured under the show's id.
  for (const d of await find('productions', byKind.get('episodes') ?? [], { title: true, path: true })) {
    out.set(`page:episodes:${d.id}`, {
      title: `All episodes · ${String(d.title ?? '')}`,
      href: typeof d.path === 'string' && d.path.startsWith('/') ? episodesHref(d.path) : null,
      adminHref: `/admin/collections/productions/${d.id}`,
      label: 'Episodes list',
    })
  }
  for (const d of await find('events', byKind.get('event') ?? [], { title: true, path: true })) {
    out.set(`page:event:${d.id}`, {
      title: String(d.title ?? ''),
      href: typeof d.path === 'string' && d.path.startsWith('/') ? d.path : null,
      adminHref: `/admin/collections/events/${d.id}`,
      label: 'Event page',
    })
  }
  return out
}

// ── The screen ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface ContentScreen {
  choices: ScreenChoices
  today: string
  /** The first day the tables hold, for All time. */
  earliest: string | null
  attention: Attention
  tiles: Tile[]
  breakdowns: Breakdown[]
  chart: Chart
  /** Every row of the chosen tab (the screen shows the first `TABLE_ROWS`; the CSV has them all). */
  table: TableRow[]
  sections: { id: number; title: string }[]
  authors: { id: number; name: string }[]
  hasChartbeat: boolean
  /** Whether the range has any rolled-up day or live figures at all. */
  hasData: boolean
  failed: Failure[]
  posthogUrl: string | null
  /** Whether the nightly rollup is switched on here (`ANALYTICS_ROLLUP`). */
  rollupOn: boolean
}

export const TABLE_ROWS = 100

export async function loadContentScreen(params: Record<string, unknown>, now = new Date()): Promise<ContentScreen> {
  const payload = await getPayload({ config: configPromise })
  const config = posthogReadConfig()
  const today = stationDayOf(now)
  const environment = environmentOf(params.env)
  const earliest = await earliestDay(payload, environment).catch(() => null)
  const choices = choicesOf(params, today, earliest)
  const { range, filter } = choices
  const failed = new Set<Failure>()
  const meta = new Map<string, ContentMeta>()

  const live = { content: [] as ContentDayRow[], visits: [] as ContentVisitRow[], pages: [] as PageDayRow[] }
  const rows = await rowsFor(payload, config, environment, range.from, range.to, today, failed, meta, live)
  const before = range.against ? await rowsFor(payload, config, environment, range.against.from, range.against.to, today, failed, meta) : null

  let info = new Map<ContentKey, ContentInfo>()
  try {
    info = await contentInfo(payload, new Set([...rows.content, ...(before?.content ?? [])].map(keyOf)))
  } catch {
    failed.add('names')
  }

  const content = filterContent(rows.content, info, filter)
  const beforeContent = before ? filterContent(before.content, info, filter) : []

  // One day: the chart is by hour, asked from PostHog.
  if (range.grain === 'hour') {
    if (!config) failed.add('hourly')
    else
      try {
        rows.series = await hourlyRows(config, environment, range.from, today, isFiltered(filter) ? content.filter((r) => r.contentType === 'post').map((r) => r.contentId) : null)
      } catch {
        rows.series = []
        failed.add('hourly')
      }
  }

  // The stored days of the range (before today) and, under a filter, the filtered stories: their visit rows and their own chart.
  const yesterday = addDays(today, -1)
  const stored = range.from <= yesterday ? { from: range.from, to: range.to < today ? range.to : yesterday } : null
  const postIds = content.filter((r) => r.contentType === 'post').map((r) => r.contentId)
  const keep = new Set(postIds)
  const livePosts = <T extends { contentType: string; contentId: number }>(list: T[]) => list.filter((r) => r.contentType === 'post' && keep.has(r.contentId))
  const visits: ContentVisitRow[] = []
  if (isFiltered(filter)) {
    if (stored) visits.push(...(await readContentVisits(payload, environment, stored.from, stored.to, { dimensions: VISIT_DIMENSIONS, postIds })))
    visits.push(...livePosts(live.visits))
    // Several days: the chart is the stories' own minutes per day, in total and by their visits' source (the stored series are the site's).
    if (range.grain !== 'hour') {
      const points: SeriesPoint[] = (stored ? await readPostSeries(payload, environment, stored.from, stored.to, postIds) : []).map(({ day, ...p }) => ({ bucket: day, ...p }))
      for (const r of livePosts(live.content)) points.push({ bucket: today, dimension: 'total', value: 'all', readSeconds: r.readSeconds, listenSeconds: r.listenSeconds, watchSeconds: r.watchSeconds })
      for (const r of livePosts(live.visits).filter((v) => v.dimension === 'source'))
        points.push({ bucket: today, dimension: 'source', value: r.value, readSeconds: r.readSeconds, listenSeconds: r.listenSeconds, watchSeconds: r.watchSeconds })
      rows.series = points
    }
  }
  // The share flags (social, search, mobile) on the Stories tab: each item's mix (a story's or a page's), against every item's together in the same range.
  let mix: ReturnType<typeof mixOf> | null = null
  let pages: { rows: PageDayRow[]; info: Map<PageKey, PageInfo> } | null = null
  if (choices.tab === 'stories') {
    const all = stored ? await readContentVisits(payload, environment, stored.from, stored.to, { dimensions: ['source', 'device'] }) : []
    const pageVisits = stored ? await readPages(payload, environment, stored.from, stored.to, ['source', 'device']) : []
    mix = mixOf([...all, ...live.visits], [...pageVisits, ...live.pages.filter((p) => p.dimension === 'source' || p.dimension === 'device')])
    // Pages are listed beside the stories, but never under a section or author filter: a page has neither.
    if (!isFiltered(filter)) {
      let info = new Map<PageKey, PageInfo>()
      try {
        info = await pageInfo(payload, new Set(rows.pages.map(pageKeyOf)))
      } catch {
        failed.add('names')
      }
      pages = { rows: rows.pages, info }
    }
  }

  // Uniques over the range: one count from PostHog when it can be asked (`uniquesPlan`), else the sum of days, labelled.
  const uniquesFor = async (from: string, to: string, r: RangeRows): Promise<Uniques | null> => {
    if (isFiltered(filter)) return null
    const plan = uniquesPlan(from, to, today, retentionDays(), { hasChartbeatDays: r.hasChartbeat })
    if (plan.kind === 'day') return { value: r.site.find((s) => s.dimension === 'total')?.uniques ?? 0, summed: r.hasChartbeat }
    if (plan.kind === 'sum' || !config) return null
    try {
      return { value: await rangeUniques(config, environment, plan.from, plan.to, today), summed: false }
    } catch {
      failed.add('uniques')
      return null
    }
  }
  const now_ = figuresOf(rows, content, filter, await uniquesFor(range.from, range.to, rows))
  const then = before && range.against ? figuresOf(before, beforeContent, filter, await uniquesFor(range.against.from, range.against.to, before)) : null
  const beforeViews = then?.figures.pageviews ?? null

  // Under a filter, story length is read from the filtered stories themselves.
  if (isFiltered(filter)) {
    const missing = content.filter((r) => r.contentType === 'post' && !meta.has(`post:${r.contentId}`)).map((r) => r.contentId)
    if (missing.length) for (const [k, m] of await loadContentMeta(payload, missing).catch(() => new Map<string, ContentMeta>())) meta.set(k, m)
  }
  const lengthFor = (r: { contentType: string; contentId: number }) => (r.contentType === 'post' ? lengthOf(meta.get(`post:${r.contentId}`)?.words ?? null) : null)

  const sectionsList = await payload
    .find({ collection: 'sections', depth: 0, limit: 200, pagination: false, overrideAccess: true, select: { title: true }, sort: 'title' })
    .then((r) => r.docs.map((d) => ({ id: Number(d.id), title: String((d as { title?: string }).title ?? '') })))
    .catch(() => [])
  const authorsList = new Map<number, string>()
  for (const i of info.values()) for (const a of i.authors) authorsList.set(a.id, a.name)

  return {
    choices,
    today,
    earliest,
    attention: attentionOf(rows, content, filter),
    tiles: tilesOf(now_.figures, then?.figures ?? null, { uniquesSummed: now_.uniquesSummed, beforeViews }),
    breakdowns: breakdownsOf(rows, content, filter, lengthFor, visits),
    chart: chartOf(rows, range.from, range.to, range.grain, choices.by),
    table: tableOf(
      choices.tab,
      choices.format,
      content,
      isFiltered(filter) ? referrerRowsOf(visits) : rows.site,
      info,
      (d) => dayLabel(d, d.slice(0, 4) !== today.slice(0, 4)),
      mix && { byContent: mix.byContent, site: mix.site.views > 0 ? mix.site : null },
      pages,
    ),
    sections: sectionsList,
    authors: [...authorsList.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
    hasChartbeat: rows.hasChartbeat,
    hasData: rows.daysWithData > 0,
    failed: [...failed],
    posthogUrl: config ? posthogProjectUrl(config.projectId) : null,
    rollupOn: process.env.ANALYTICS_ROLLUP === 'on',
  }
}

// ── Analytics > Support ──────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export interface SupportChoices {
  environment: RollupEnvironment
  range: ScreenRange
  /** What the chart counts, and what the table ranks by (`?chart=`, `?rank=`). */
  chart: SupportMeasure
  rank: SupportMeasure
  /** The surge day asked about (`?day=`), if it is a surge day in the range. */
  day: string | null
}

export interface SupportScreen {
  choices: SupportChoices
  today: string
  earliest: string | null
  tiles: SupportTile[]
  chart: SupportChart
  /** The range's surge days, newest first, for the list under the chart. */
  surgeDays: { day: string; label: string; clicks: string }[]
  surge: SurgePanel | null
  table: SupportRow[]
  rates: RateGroup[]
  hasData: boolean
  failed: Failure[]
  posthogUrl: string | null
  rollupOn: boolean
}

export const SUPPORT_TABLE_ROWS = 50

const totalDay = (day: string, rows: readonly SupportDayRow[]): Omit<SupportDay, 'trailingMean' | 'historyDays' | 'surge'> => {
  const t = rows.find((r) => r.dimension === 'total')
  return { day, appealsSeen: t?.appealsSeen ?? 0, appealsClicked: t?.appealsClicked ?? 0, giveVisits: t?.giveVisits ?? 0, formClicks: t?.formClicks ?? 0, sessions: t?.sessions ?? 0 }
}

/**
 * The Support screen's data. Past days from `analytics_support_days` and the content table's appeal and path columns; today from PostHog
 * (the same cached read as Content's). The usual line needs the 28 days before the range, so they are read too.
 */
export async function loadSupportScreen(params: Record<string, unknown>, now = new Date()): Promise<SupportScreen> {
  const payload = await getPayload({ config: configPromise })
  const config = posthogReadConfig()
  const today = stationDayOf(now)
  const yesterday = addDays(today, -1)
  const environment = environmentOf(params.env)
  const earliest = await earliestDay(payload, environment).catch(() => null)
  const range = parseRange(params, today, earliest)
  const failed = new Set<Failure>()
  const meta = new Map<string, ContentMeta>()
  const label = (d: string) => dayLabel(d, d.slice(0, 4) !== today.slice(0, 4))

  // Stored days: the range, the 28 days before it (for the usual line), and the comparison.
  const storedTo = range.to < today ? range.to : yesterday
  const inRange = range.from <= yesterday ? await readSupportRange(payload, environment, range.from, storedTo) : { days: [], rows: [] }
  const history = await readSupportRange(payload, environment, addDays(range.from, -SURGE_WINDOW_DAYS), addDays(range.from, -1)).then((r) => r.days)
  const against = range.against ? await readSupportRange(payload, environment, range.against.from, range.against.to < today ? range.against.to : yesterday) : null

  // Today, live.
  let live: Awaited<ReturnType<typeof todayRows>> | null = null
  const days = [...history, ...inRange.days]
  const rows = [...inRange.rows]
  if (range.to >= today) {
    if (!config) failed.add('today')
    else
      try {
        live = await todayRows(config, environment, today)
        for (const [k, m] of live.meta) meta.set(k, m)
        rows.push(...live.support)
        days.push(withSurge(totalDay(today, live.support), await formClicksBefore(payload, environment, today)))
      } catch (e) {
        // Which query failed and PostHog's status (`runRollupQueries`), for the runtime logs; the screen names only the part.
        console.error(`Analytics: today's figures from PostHog failed: ${e instanceof Error ? e.message : 'unknown error'}`)
        failed.add('today')
      }
  }

  const choices: SupportChoices = {
    environment,
    range,
    chart: SUPPORT_MEASURES.includes(params.chart as SupportMeasure) ? (params.chart as SupportMeasure) : 'form',
    rank: SUPPORT_MEASURES.includes(params.rank as SupportMeasure) ? (params.rank as SupportMeasure) : 'form',
    day: null,
  }
  const surges = surgeDaysOf(days, range.from, range.to)
  if (typeof params.day === 'string' && isDay(params.day)) choices.day = surges.find((d) => d.day === params.day)?.day ?? null

  // Content and pages: the range's rows (stored and today's), for the table.
  const stored = await rowsFor(payload, null, environment, range.from, range.to < today ? range.to : yesterday, today, new Set(), meta)
  const merged = live ? mergeRows({ ...emptyRows(), content: stored.content, pages: stored.pages }, live.rows) : stored
  const content = merged.content
  const pageRows = merged.pages

  // The surge day's content and arrival.
  let surgeRead: Awaited<ReturnType<typeof readSupportDay>> | null = null
  if (choices.day === today && live)
    surgeRead = {
      arrival: live.support.filter((r) => r.dimension === 'arrival'),
      content: live.rows.content.filter((r) => r.supportSessions > 0).map((r) => ({ contentType: r.contentType, contentId: r.contentId, visits: r.supportSessions })).sort((a, b) => b.visits - a.visits),
      pages: live.rows.pages.filter((r) => r.supportSessions > 0).map((r) => ({ pageKind: r.pageKind, pageId: r.pageId, visits: r.supportSessions })).sort((a, b) => b.visits - a.visits),
    }
  else if (choices.day) surgeRead = await readSupportDay(payload, environment, choices.day)

  let info = new Map<ContentKey, ContentInfo>()
  try {
    info = await contentInfo(payload, new Set([...content.filter((r) => r.supportSessions > 0 || r.appealsClicked > 0).map(keyOf), ...(surgeRead?.content.slice(0, 10).map(keyOf) ?? [])]))
  } catch {
    failed.add('names')
  }
  let pagesInfo = new Map<PageKey, PageInfo>()
  try {
    pagesInfo = await pageInfo(payload, new Set([...pageRows.filter((r) => r.supportSessions > 0 || r.appealsClicked > 0).map(pageKeyOf), ...(surgeRead?.pages.slice(0, 10).map(pageKeyOf) ?? [])]))
  } catch {
    failed.add('names')
  }

  const before = against ? totalsOf(against.rows) : null
  const surgeDay = choices.day ? days.find((d) => d.day === choices.day) : undefined
  return {
    choices,
    today,
    earliest,
    tiles: supportTilesOf(totalsOf(rows), before),
    chart: supportChartOf(days, range.from, range.to, choices.chart),
    surgeDays: surges.map((d) => ({ day: d.day, label: dayLabel(d.day, d.day.slice(0, 4) !== today.slice(0, 4)), clicks: String(d.formClicks) })),
    surge: surgeDay && surgeRead ? surgePanelOf(surgeDay, surgeRead, info, label, 10, { pageInfo: pagesInfo, weekdayUsual: weekdayUsualOf(days, surgeDay.day) }) : null,
    table: supportTableOf(content, info, choices.rank, label, { rows: pageRows, info: pagesInfo }),
    rates: rateGroupsOf(rows),
    hasData: inRange.days.length > 0 || live !== null,
    failed: [...failed],
    posthogUrl: config ? posthogProjectUrl(config.projectId) : null,
    rollupOn: process.env.ANALYTICS_ROLLUP === 'on',
  }
}
