// Turns the rollup's query results (`queries.ts`) into the rows of the daily tables (`src/db/analyticsDays.ts`). Pure.
//
// Totals only: a browser's anonymous id is used here to count browsers and their frequency and is never kept. Titles, authors and sections are
// never stored: the screens join them from Payload by content id.

import { LIST_PAGES, PAGE_KINDS, type PageKind } from '@/lib/analytics/events'

import { REFERRERS_KEPT, arrivalOf, deviceOf, formatOf, frequencyOf, lengthOf, referrerHostOf, regionOf, sourceOf, type FrequencyCategory } from './classify'
import { ROW_LIMIT, type RollupQueryName } from './queries'

export type Rows = unknown[][]

export type ContentType = 'post' | 'show' | 'clip'

/** One day of one piece of content (`analytics_content_days`). */
export interface ContentDayRow {
  contentType: ContentType
  contentId: number
  views: number
  uniques: number
  qualityViews: number
  /** Page views of it that attention saw (the denominator of the scroll average and of quality views). */
  attentionViews: number
  readSeconds: number
  listenSeconds: number
  watchSeconds: number
  /** The sum of each attention view's deepest scroll, 0 to 100: divided by `attentionViews` it is the average depth. */
  scrollPctSum: number
  engagedReads: number
  audioStarts: number
  audioCompletes: number
  videoStarts: number
  videoCompletes: number
  appealsSeen: number
  appealsClicked: number
  /** Visits in which it was seen before a click through to the donation form. */
  supportSessions: number
  /** Its `content_viewed` views that belong to a visit (PostHog only; 0 on Chartbeat's rows): the base of its recirculation. */
  sessionViews: number
  /** Of those, the views followed by another page view in the same visit. */
  recirculated: number
}

export const VISIT_DIMENSIONS = ['source', 'referrer', 'device', 'region', 'frequency'] as const
export type VisitDimension = (typeof VISIT_DIMENSIONS)[number]

/**
 * One day of one piece of content by one value of how its visits arrived, where from, on what, and how often the browser comes
 * (`analytics_content_visit_days`, PostHog only). Within one dimension a piece of content's rows add up to all its views and seconds;
 * `referrer` holds only the visits from a named site (its busiest `REFERRERS_PER_CONTENT`, the rest as `other`).
 */
export interface ContentVisitRow {
  contentType: ContentType
  contentId: number
  dimension: VisitDimension
  value: string
  /** Page views on the content's own page, as attention saw them (`attentionViews` on the content row). */
  views: number
  qualityViews: number
  /** Browsers that day: summed over days or items it is a sum of daily uniques. */
  uniques: number
  readSeconds: number
  listenSeconds: number
  watchSeconds: number
}

/** How many referring sites one piece of content keeps by name a day; the rest are added up as `other`. */
export const REFERRERS_PER_CONTENT = 10

/**
 * One day of one page that is not content (`analytics_page_days`, PostHog only): its totals (`dimension` `total`, value `all`), and its views and
 * reading by its visits' source, referring site, device, region and the browser's frequency (the content visit rows' dimensions). Pages are kept
 * apart from content so no editorial figure (sections, authors, topics, story length, a filter) counts them.
 */
export interface PageDayRow {
  pageKind: PageKind
  /** The record's id, or for a `list` page its fixed name (`LIST_PAGES`). */
  pageId: string
  dimension: 'total' | VisitDimension
  value: string
  /** On the total row: `page_viewed` views. On a visit row: page views as attention saw them. */
  views: number
  uniques: number
  qualityViews: number
  /** Page views attention saw (total row only; the denominator of the scroll average). */
  attentionViews: number
  readSeconds: number
  scrollPctSum: number
  /** Total row only: visits in which it was seen before a click through to the donation form, and appeals seen and clicked on it. */
  supportSessions: number
  appealsSeen: number
  appealsClicked: number
}

export const SITE_DIMENSIONS = ['total', 'source', 'referrer', 'device', 'region', 'frequency', 'length', 'format'] as const
export type SiteDimension = (typeof SITE_DIMENSIONS)[number]

/** One day of one breakdown value (`analytics_site_days`). For `length` and `format`, `uniques` is the sum of each item's browsers and sessions are not known (0). */
export interface SiteDayRow {
  dimension: SiteDimension
  value: string
  views: number
  uniques: number
  sessions: number
  /** Page views followed by another page view in the same visit. */
  recirculated: number
  qualityViews: number
  readSeconds: number
  listenSeconds: number
  watchSeconds: number
}

export const SUPPORT_DIMENSIONS = ['total', 'surface', 'format', 'frequency', 'choice', 'arrival'] as const
export type SupportDimension = (typeof SUPPORT_DIMENSIONS)[number]

/** One day of one support breakdown value (`analytics_support_days`). */
export interface SupportDayRow {
  dimension: SupportDimension
  value: string
  appealsSeen: number
  appealsClicked: number
  giveVisits: number
  formClicks: number
  sessions: number
}

/** What the rollup reads from a record to sort it by length and format. */
export interface ContentMeta {
  contentType: ContentType
  contentId: number
  /** A post's `format` (web, audio, video, live). */
  format: string | null
  /** The story's words, or null for a page with no story text. */
  words: number | null
}

export interface ShapedDay {
  content: ContentDayRow[]
  site: SiteDayRow[]
  support: SupportDayRow[]
  visits: ContentVisitRow[]
  pages: PageDayRow[]
  /** Queries that returned `ROW_LIMIT` rows and so may be cut: the day is still written, and the job reports these. */
  truncated: RollupQueryName[]
}

const num = (v: unknown): number => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : 0
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0
}
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null)

/** A content id as the database has it: a whole number. Anything else (a forged or malformed id) is left out. */
export const contentIdOf = (v: unknown): number | null => {
  const s = typeof v === 'number' ? String(v) : str(v)
  return s && /^\d{1,10}$/.test(s) ? Number(s) : null
}

/** A story or an episode is a post; a show page a show; a clip a clip. Video events carry no kind: they are clips. */
export function contentTypeOf(kind: unknown, fallback: ContentType | null = null): ContentType | null {
  if (kind === 'story' || kind === 'episode') return 'post'
  if (kind === 'show' || kind === 'clip') return kind
  return kind == null ? fallback : null
}

const emptyContent = (contentType: ContentType, contentId: number): ContentDayRow => ({
  contentType, contentId, views: 0, uniques: 0, qualityViews: 0, attentionViews: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0, scrollPctSum: 0,
  engagedReads: 0, audioStarts: 0, audioCompletes: 0, videoStarts: 0, videoCompletes: 0, appealsSeen: 0, appealsClicked: 0, supportSessions: 0,
  sessionViews: 0, recirculated: 0,
})

/** The per-content rows. A row with nothing in it is left out. */
export function shapeContent(results: Partial<Record<RollupQueryName, Rows>>): ContentDayRow[] {
  const rows = new Map<string, ContentDayRow>()
  const at = (kind: unknown, id: unknown, fallback: ContentType | null = null): ContentDayRow | null => {
    const type = contentTypeOf(kind, fallback)
    const contentId = contentIdOf(id)
    if (!type || contentId === null) return null
    const key = `${type}:${contentId}`
    let row = rows.get(key)
    if (!row) rows.set(key, (row = emptyContent(type, contentId)))
    return row
  }

  for (const [kind, id, read, listen, watch] of results.attention ?? []) {
    const row = at(kind, id)
    if (!row) continue
    row.readSeconds += num(read)
    row.listenSeconds += num(listen)
    row.watchSeconds += num(watch)
  }
  // Attention's page views: the views of a clip (which has no `content_viewed`), and quality views and scroll for everything.
  const attentionUniques = new Map<ContentDayRow, number>()
  for (const [kind, id, views, quality, scroll, who] of results.views ?? []) {
    const row = at(kind, id)
    if (!row) continue
    row.attentionViews += num(views)
    row.qualityViews += num(quality)
    row.scrollPctSum += num(scroll)
    attentionUniques.set(row, (attentionUniques.get(row) ?? 0) + num(who))
  }
  for (const [kind, id, views, uniques, engaged] of results.contentEvents ?? []) {
    const row = at(kind, id)
    if (!row) continue
    row.views += num(views)
    row.uniques += num(uniques)
    row.engagedReads += num(engaged)
  }
  for (const row of rows.values()) {
    if (row.contentType === 'clip') {
      row.views = row.attentionViews
      row.uniques = attentionUniques.get(row) ?? 0
    }
    // A view can be quality only if it was a view: attention may have seen a page view that `content_viewed` did not (a blocked script).
    row.qualityViews = Math.min(row.qualityViews, Math.max(row.views, row.attentionViews))
  }
  for (const [kind, id, audioStarts, audioCompletes, videoStarts, videoCompletes] of results.media ?? []) {
    const row = at(kind, id, 'clip')
    if (!row) continue
    row.audioStarts += num(audioStarts)
    row.audioCompletes += num(audioCompletes)
    row.videoStarts += num(videoStarts)
    row.videoCompletes += num(videoCompletes)
  }
  for (const [, id, , , seen, clicked] of results.appeals ?? []) {
    if (id == null) continue
    const row = at('story', id)
    if (!row) continue
    row.appealsSeen += num(seen)
    row.appealsClicked += num(clicked)
  }
  for (const [kind, id, sessions] of results.paths ?? []) {
    const row = at(kind, id)
    if (row) row.supportSessions += num(sessions)
  }
  for (const [kind, id, views, recirculated] of results.recirculation ?? []) {
    const row = at(kind, id)
    if (!row) continue
    row.sessionViews += num(views)
    row.recirculated += Math.min(num(recirculated), num(views))
  }

  const isEmpty = (r: ContentDayRow) =>
    r.views + r.attentionViews + r.readSeconds + r.listenSeconds + r.watchSeconds + r.audioStarts + r.videoStarts + r.appealsSeen + r.supportSessions === 0
  return [...rows.values()].filter((r) => !isEmpty(r)).sort((a, b) => a.contentType.localeCompare(b.contentType) || a.contentId - b.contentId)
}

/** One visit, from the `sessions` query. */
interface Visit {
  who: string | null
  source: string
  /** How it arrived, as the Support screen names it (`arrivalOf`: a network by name, a tagged email as a newsletter). */
  arrival: string
  referrer: string | null
  device: string
  region: string
  frequency: FrequencyCategory
  pageviews: number
  read: number
  listen: number
  watch: number
  give: number
  appealsSeen: number
  appealsClicked: number
  formClicks: number
}

function visitsOf(results: Partial<Record<RollupQueryName, Rows>>): Visit[] {
  const priorDays = new Map<string, number>()
  for (const [who, days] of results.frequency ?? []) {
    const id = str(who)
    if (id) priorDays.set(id, num(days))
  }
  return (results.sessions ?? []).map(([, who, referrer, medium, utmSource, device, country, state, city, pv, read, listen, watch, give, seen, clicked, form]) => {
    const id = str(who)
    return {
      who: id,
      source: sourceOf(str(referrer), str(medium), str(utmSource)),
      arrival: arrivalOf(str(referrer), str(medium), str(utmSource)),
      referrer: referrerHostOf(str(referrer)),
      device: deviceOf(str(device)),
      region: regionOf(str(country), str(state), str(city)),
      frequency: frequencyOf(id ? (priorDays.get(id) ?? 0) : 0),
      pageviews: num(pv),
      read: num(read),
      listen: num(listen),
      watch: num(watch),
      give: num(give),
      appealsSeen: num(seen),
      appealsClicked: num(clicked),
      formClicks: num(form),
    }
  })
}

/** Site rows for one dimension, from the visits. Browsers are counted once per value. */
function siteRowsBy(dimension: SiteDimension, visits: readonly Visit[], valueOf: (v: Visit) => string): SiteDayRow[] {
  const groups = new Map<string, { row: SiteDayRow; who: Set<string> }>()
  for (const v of visits) {
    const value = valueOf(v)
    let g = groups.get(value)
    if (!g) groups.set(value, (g = { row: { dimension, value, views: 0, uniques: 0, sessions: 0, recirculated: 0, qualityViews: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0 }, who: new Set() }))
    g.row.readSeconds += v.read
    g.row.listenSeconds += v.listen
    g.row.watchSeconds += v.watch
    if (v.pageviews > 0) {
      g.row.views += v.pageviews
      g.row.sessions += 1
      g.row.recirculated += v.pageviews - 1
      if (v.who) g.who.add(v.who)
    }
  }
  return [...groups.values()].map(({ row, who }) => ({ ...row, uniques: who.size })).sort((a, b) => a.value.localeCompare(b.value))
}

/**
 * The site-level rows: totals, and breakdowns by source, device, region, visitor frequency, story length and format. The totals and the visit
 * breakdowns are the whole site's, pages included (reading on the home page is the site's, as Chartbeat counts it); story length and format are
 * content only.
 */
export function shapeSite(
  results: Partial<Record<RollupQueryName, Rows>>,
  content: readonly ContentDayRow[],
  meta: ReadonlyMap<string, ContentMeta>,
  pages: readonly PageDayRow[] = [],
): SiteDayRow[] {
  const visits = visitsOf(results)
  // A total row always, even for a day with no visits, so a day that was rolled up is known to have been.
  const total = siteRowsBy('total', visits, () => 'all')
  if (!total[0]) total.push({ dimension: 'total', value: 'all', views: 0, uniques: 0, sessions: 0, recirculated: 0, qualityViews: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0 })
  if (total[0])
    total[0].qualityViews = content.reduce((n, r) => n + r.qualityViews, 0) + pages.filter((p) => p.dimension === 'total').reduce((n, p) => n + p.qualityViews, 0)
  const byContent = (dimension: 'length' | 'format', valueOf: (r: ContentDayRow, m: ContentMeta | undefined) => string): SiteDayRow[] => {
    const groups = new Map<string, SiteDayRow>()
    for (const r of content) {
      const value = valueOf(r, meta.get(`${r.contentType}:${r.contentId}`))
      const g = groups.get(value) ?? { dimension, value, views: 0, uniques: 0, sessions: 0, recirculated: 0, qualityViews: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0 }
      g.views += r.views
      g.uniques += r.uniques
      g.qualityViews += r.qualityViews
      g.readSeconds += r.readSeconds
      g.listenSeconds += r.listenSeconds
      g.watchSeconds += r.watchSeconds
      groups.set(value, g)
    }
    return [...groups.values()].sort((a, b) => a.value.localeCompare(b.value))
  }
  // Referring sites: the busiest by name, the rest as `other`, so a day's rows stay few.
  const referrers = siteRowsBy('referrer', visits.filter((v) => v.referrer), (v) => v.referrer!).sort((a, b) => b.views - a.views || a.value.localeCompare(b.value))
  const kept = referrers.slice(0, REFERRERS_KEPT)
  const rest = referrers.slice(REFERRERS_KEPT)
  if (rest.length > 0) {
    kept.push(rest.reduce((o, r) => ({ ...o, views: o.views + r.views, uniques: o.uniques + r.uniques, sessions: o.sessions + r.sessions, recirculated: o.recirculated + r.recirculated, readSeconds: o.readSeconds + r.readSeconds, listenSeconds: o.listenSeconds + r.listenSeconds, watchSeconds: o.watchSeconds + r.watchSeconds }), { dimension: 'referrer' as const, value: 'other', views: 0, uniques: 0, sessions: 0, recirculated: 0, qualityViews: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0 }))
  }
  return [
    ...total,
    ...siteRowsBy('source', visits, (v) => v.source),
    ...kept,
    ...siteRowsBy('device', visits, (v) => v.device),
    ...siteRowsBy('region', visits, (v) => v.region),
    ...siteRowsBy('frequency', visits, (v) => v.frequency),
    ...byContent('length', (r, m) => (r.contentType === 'post' ? lengthOf(m?.words ?? null) : 'none')),
    ...byContent('format', (r, m) => formatOf(r.contentType, m?.format)),
  ]
}

/** The support rows: totals, appeals by place and by the story's format, everything by visitor frequency, form clicks by choice and by arrival. */
export function shapeSupport(results: Partial<Record<RollupQueryName, Rows>>, meta: ReadonlyMap<string, ContentMeta>): SupportDayRow[] {
  const visits = visitsOf(results)
  const blank = (dimension: SupportDimension, value: string): SupportDayRow => ({ dimension, value, appealsSeen: 0, appealsClicked: 0, giveVisits: 0, formClicks: 0, sessions: 0 })
  const add = (row: SupportDayRow, v: Visit) => {
    row.appealsSeen += v.appealsSeen
    row.appealsClicked += v.appealsClicked
    row.giveVisits += v.give
    row.formClicks += v.formClicks
    row.sessions += 1
  }

  const total = blank('total', 'all')
  const frequency = new Map<string, SupportDayRow>()
  const arrival = new Map<string, SupportDayRow>()
  for (const v of visits) {
    add(total, v)
    const f = frequency.get(v.frequency) ?? blank('frequency', v.frequency)
    add(f, v)
    frequency.set(v.frequency, f)
    if (v.formClicks > 0) {
      const a = arrival.get(v.arrival) ?? blank('arrival', v.arrival)
      add(a, v)
      arrival.set(v.arrival, a)
    }
  }

  const surface = new Map<string, SupportDayRow>()
  const format = new Map<string, SupportDayRow>()
  for (const [where, id, , , seen, clicked] of results.appeals ?? []) {
    const place = str(where)
    if (!place || !/^[a-z_]{1,32}$/.test(place)) continue
    const s = surface.get(place) ?? blank('surface', place)
    s.appealsSeen += num(seen)
    s.appealsClicked += num(clicked)
    surface.set(place, s)
    const contentId = contentIdOf(id)
    const value = contentId === null ? 'none' : formatOf('post', meta.get(`post:${contentId}`)?.format)
    const f = format.get(value) ?? blank('format', value)
    f.appealsSeen += num(seen)
    f.appealsClicked += num(clicked)
    format.set(value, f)
  }

  const choice = new Map<string, SupportDayRow>()
  for (const [frequencyKey, count] of results.choices ?? []) {
    const key = str(frequencyKey)
    const value = key && /^[A-Za-z0-9_-]{1,64}$/.test(key) ? key.toLowerCase() : 'unknown'
    const c = choice.get(value) ?? blank('choice', value)
    c.formClicks += num(count)
    choice.set(value, c)
  }

  const sorted = (m: Map<string, SupportDayRow>) => [...m.values()].sort((a, b) => a.value.localeCompare(b.value))
  return [total, ...sorted(surface), ...sorted(format), ...sorted(frequency), ...sorted(choice), ...sorted(arrival)]
}

/**
 * The per-content visit rows: each piece of content's views and seconds by its visits' source, referring site, device, region and the
 * browser's frequency. A row with nothing in it is left out.
 */
export function shapeVisits(results: Partial<Record<RollupQueryName, Rows>>): ContentVisitRow[] {
  const rows = new Map<string, ContentVisitRow>()
  const add = (kind: unknown, id: unknown, dimension: VisitDimension, value: string, m: unknown[]) => {
    const contentType = contentTypeOf(kind)
    const contentId = contentIdOf(id)
    if (!contentType || contentId === null) return
    const key = `${contentType}:${contentId}|${dimension}|${value}`
    let row = rows.get(key)
    if (!row) rows.set(key, (row = { contentType, contentId, dimension, value, views: 0, qualityViews: 0, uniques: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0 }))
    const [views, quality, who, read, listen, watch] = m
    row.views += num(views)
    row.qualityViews += Math.min(num(quality), num(views))
    row.uniques += num(who)
    row.readSeconds += num(read)
    row.listenSeconds += num(listen)
    row.watchSeconds += num(watch)
  }
  for (const [kind, id, referrer, medium, utmSource, ...m] of results.visitSource ?? []) {
    add(kind, id, 'source', sourceOf(str(referrer), str(medium), str(utmSource)), m)
    const host = referrerHostOf(str(referrer))
    if (host) add(kind, id, 'referrer', host, m)
  }
  for (const [kind, id, device, ...m] of results.visitDevice ?? []) add(kind, id, 'device', deviceOf(str(device)), m)
  for (const [kind, id, country, state, city, ...m] of results.visitRegion ?? []) add(kind, id, 'region', regionOf(str(country), str(state), str(city)), m)
  for (const [kind, id, days, ...m] of results.visitFrequency ?? []) add(kind, id, 'frequency', frequencyOf(num(days)), m)

  const out = capReferrers(
    [...rows.values()].filter((r) => r.views + r.readSeconds + r.listenSeconds + r.watchSeconds > 0),
    (r) => `${r.contentType}:${r.contentId}`,
    (o, r) => ({ ...o, views: o.views + r.views, qualityViews: o.qualityViews + r.qualityViews, uniques: o.uniques + r.uniques, readSeconds: o.readSeconds + r.readSeconds, listenSeconds: o.listenSeconds + r.listenSeconds, watchSeconds: o.watchSeconds + r.watchSeconds }),
    (first) => ({ ...first, value: 'other', views: 0, qualityViews: 0, uniques: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0 }),
  )
  return out.sort(
    (a, b) => a.contentType.localeCompare(b.contentType) || a.contentId - b.contentId || a.dimension.localeCompare(b.dimension) || a.value.localeCompare(b.value),
  )
}

/** Each item keeps its busiest referring sites by name (`REFERRERS_PER_CONTENT`), the rest added up as `other`; other dimensions pass through. */
function capReferrers<T extends { dimension: string; value: string; views: number }>(rows: readonly T[], itemOf: (r: T) => string, add: (o: T, r: T) => T, other: (first: T) => T): T[] {
  const referrers = new Map<string, T[]>()
  const out: T[] = []
  for (const r of rows) {
    if (r.dimension !== 'referrer') out.push(r)
    else referrers.set(itemOf(r), [...(referrers.get(itemOf(r)) ?? []), r])
  }
  for (const list of referrers.values()) {
    list.sort((a, b) => b.views - a.views || a.value.localeCompare(b.value))
    out.push(...list.slice(0, REFERRERS_PER_CONTENT))
    const rest = list.slice(REFERRERS_PER_CONTENT)
    if (rest.length) out.push(rest.reduce(add, other(rest[0]!)))
  }
  return out
}

/** A page as stored: a kind from the list and a record id (a `list` page: one of its fixed names). Anything else is left out. */
export function pageIdOf(kind: unknown, id: unknown): { pageKind: PageKind; pageId: string } | null {
  if (typeof kind !== 'string' || !(PAGE_KINDS as readonly string[]).includes(kind)) return null
  const pageKind = kind as PageKind
  if (pageKind === 'list') return typeof id === 'string' && (LIST_PAGES as readonly string[]).includes(id) ? { pageKind, pageId: id } : null
  const contentId = contentIdOf(id)
  return contentId === null || contentId === 0 ? null : { pageKind, pageId: String(contentId) }
}

/** The page rows: each page's totals, and its views by its visits' source, referring site, device, region and frequency. Empty rows are left out. */
export function shapePages(results: Partial<Record<RollupQueryName, Rows>>): PageDayRow[] {
  const rows = new Map<string, PageDayRow>()
  const at = (kind: unknown, id: unknown, dimension: PageDayRow['dimension'] = 'total', value = 'all'): PageDayRow | null => {
    const page = pageIdOf(kind, id)
    if (!page) return null
    const key = `${page.pageKind}:${page.pageId}|${dimension}|${value}`
    let row = rows.get(key)
    if (!row)
      rows.set(key, (row = { ...page, dimension, value, views: 0, uniques: 0, qualityViews: 0, attentionViews: 0, readSeconds: 0, scrollPctSum: 0, supportSessions: 0, appealsSeen: 0, appealsClicked: 0 }))
    return row
  }
  for (const [kind, id, views, uniques] of results.pageEvents ?? []) {
    const row = at(kind, id)
    if (!row) continue
    row.views += num(views)
    row.uniques += num(uniques)
  }
  for (const [kind, id, views, quality, scroll, , read] of results.pageViews ?? []) {
    const row = at(kind, id)
    if (!row) continue
    row.attentionViews += num(views)
    row.qualityViews += num(quality)
    row.scrollPctSum += num(scroll)
    row.readSeconds += num(read)
  }
  for (const [kind, id, sessions] of results.pagePaths ?? []) {
    const row = at(kind, id)
    if (row) row.supportSessions += num(sessions)
  }
  for (const [, , kind, id, seen, clicked] of results.appeals ?? []) {
    if (kind == null || id == null) continue
    const row = at(kind, id)
    if (!row) continue
    row.appealsSeen += num(seen)
    row.appealsClicked += num(clicked)
  }
  for (const row of rows.values()) row.qualityViews = Math.min(row.qualityViews, Math.max(row.views, row.attentionViews))

  const visit = (kind: unknown, id: unknown, dimension: VisitDimension, value: string, m: unknown[]) => {
    const row = at(kind, id, dimension, value)
    if (!row) return
    const [views, quality, who, read] = m
    row.views += num(views)
    row.attentionViews += num(views)
    row.qualityViews += Math.min(num(quality), num(views))
    row.uniques += num(who)
    row.readSeconds += num(read)
  }
  for (const [kind, id, referrer, medium, utmSource, ...m] of results.pageVisitSource ?? []) {
    visit(kind, id, 'source', sourceOf(str(referrer), str(medium), str(utmSource)), m)
    const host = referrerHostOf(str(referrer))
    if (host) visit(kind, id, 'referrer', host, m)
  }
  for (const [kind, id, device, ...m] of results.pageVisitDevice ?? []) visit(kind, id, 'device', deviceOf(str(device)), m)
  for (const [kind, id, country, state, city, ...m] of results.pageVisitRegion ?? []) visit(kind, id, 'region', regionOf(str(country), str(state), str(city)), m)
  for (const [kind, id, days, ...m] of results.pageVisitFrequency ?? []) visit(kind, id, 'frequency', frequencyOf(num(days)), m)

  const kept = [...rows.values()].filter((r) => r.views + r.attentionViews + r.readSeconds + r.supportSessions + r.appealsSeen > 0)
  return capReferrers(
    kept,
    (r) => `${r.pageKind}:${r.pageId}`,
    (o, r) => ({ ...o, views: o.views + r.views, attentionViews: o.attentionViews + r.attentionViews, qualityViews: o.qualityViews + r.qualityViews, uniques: o.uniques + r.uniques, readSeconds: o.readSeconds + r.readSeconds }),
    (first) => ({ ...first, value: 'other', views: 0, attentionViews: 0, qualityViews: 0, uniques: 0, readSeconds: 0 }),
  ).sort((a, b) => a.pageKind.localeCompare(b.pageKind) || a.pageId.localeCompare(b.pageId) || a.dimension.localeCompare(b.dimension) || a.value.localeCompare(b.value))
}

/** The whole day, with the queries that may have been cut by `ROW_LIMIT`. */
export function shapeDay(results: Partial<Record<RollupQueryName, Rows>>, meta: ReadonlyMap<string, ContentMeta>): ShapedDay {
  const content = shapeContent(results)
  const pages = shapePages(results)
  return {
    content,
    site: shapeSite(results, content, meta, pages),
    support: shapeSupport(results, meta),
    visits: shapeVisits(results),
    pages,
    truncated: (Object.entries(results) as [RollupQueryName, Rows][]).filter(([, rows]) => rows.length >= ROW_LIMIT).map(([name]) => name),
  }
}
