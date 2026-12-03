import { describe, expect, it, vi } from 'vitest'

import { canSeeAudience } from '@/access/permissions'
import { ADMIN_NAV, pruneNav } from '@/lib/admin-nav'
import type { ContentDayRow, ContentVisitRow, PageDayRow, SiteDayRow } from '@/lib/analytics-rollup/shape'
import { posthogReadConfig, runHogQL } from '@/lib/audience-report/posthog-api'

import { hourlyQuery, shapeHourly } from './queries'
import { bucketsOf, compareLabel, grainOf, parseRange, rangeLabel, rangeParams, yearBefore } from './range'
import {
  breakdownsOf,
  changeOf,
  chartOf,
  completionOf,
  emptyRows,
  figuresOf,
  filterContent,
  flagsOf,
  fmtDuration,
  mergeRows,
  mixOf,
  niceScale,
  noFilter,
  referrerRowsOf,
  rowsOfDay,
  shareFlagsOf,
  tableCsv,
  tableOf,
  tilesOf,
  type ContentInfo,
  type ContentKey,
  type PageInfo,
  type PageKey,
  type RangeRows,
} from './report'
import { hrefWith, screenParamsOf } from './url'

const TODAY = '2026-12-02'

describe('the date range', () => {
  it('defaults to yesterday compared with the day before', () => {
    const r = parseRange({}, TODAY)
    expect(r).toMatchObject({ preset: 'yesterday', from: '2026-12-01', to: '2026-12-01', days: 1, compare: 'previous', against: { from: '2026-11-30', to: '2026-11-30' }, grain: 'hour', includesToday: false })
    expect(rangeLabel(r)).toBe('Yesterday, Dec. 1, 2026')
    expect(compareLabel(r)).toBe('vs. Nov. 30')
  })
  it('ends every preset but Today yesterday', () => {
    expect(parseRange({ range: 'today' }, TODAY)).toMatchObject({ from: TODAY, to: TODAY, includesToday: true })
    expect(parseRange({ range: '7d' }, TODAY)).toMatchObject({ from: '2026-11-25', to: '2026-12-01', days: 7, grain: 'day' })
    expect(parseRange({ range: '28d' }, TODAY)).toMatchObject({ from: '2026-11-04', days: 28 })
    expect(parseRange({ range: '90d' }, TODAY)).toMatchObject({ days: 90, grain: 'day' })
    expect(parseRange({ range: 'year' }, TODAY)).toMatchObject({ from: '2026-01-01', to: '2026-12-01', days: 335, grain: 'week' })
    expect(parseRange({ range: 'year' }, '2027-01-01')).toMatchObject({ from: '2027-01-01', to: '2027-01-01' })
    expect(parseRange({ range: '12m' }, TODAY)).toMatchObject({ from: '2025-12-02', to: '2026-12-01', days: 365 })
    expect(parseRange({ range: 'all' }, TODAY, '2019-03-04')).toMatchObject({ from: '2019-03-04', grain: 'month' })
    expect(parseRange({ range: 'all' }, TODAY, null)).toMatchObject({ from: '2026-12-01', to: '2026-12-01' })
    expect(rangeLabel(parseRange({ range: '28d' }, TODAY))).toBe('Last 28 days, Nov. 4 to Dec. 1, 2026')
  })
  it('takes a custom range only as two real days, in order, not after today and at most ten years', () => {
    expect(parseRange({ from: '2026-11-03', to: '2026-11-09' }, TODAY)).toMatchObject({ preset: 'custom', from: '2026-11-03', to: '2026-11-09', days: 7 })
    expect(parseRange({ from: '2026-11-03', to: TODAY }, TODAY)).toMatchObject({ preset: 'custom', includesToday: true })
    for (const bad of [
      { from: '2026-11-09', to: '2026-11-03' },
      { from: '2026-11-03', to: '2026-12-03' },
      { from: '2026-02-30', to: '2026-03-01' },
      { from: "2026-11-03' or 1=1", to: '2026-11-04' },
      { from: '1999-12-31', to: '2000-01-02' },
      { from: '2010-01-01', to: '2026-11-01' },
      { range: 'forever' },
      { range: ['7d'] },
    ])
      expect(parseRange(bad, TODAY)).toMatchObject({ preset: 'yesterday' })
    // A preset in the address wins over days.
    expect(parseRange({ range: '7d', from: '2026-11-03', to: '2026-11-09' }, TODAY)).toMatchObject({ preset: '7d' })
  })
  it('compares with the period before, the same days a year earlier, or nothing', () => {
    expect(parseRange({ range: '7d' }, TODAY).against).toEqual({ from: '2026-11-18', to: '2026-11-24' })
    expect(parseRange({ range: '7d', compare: 'last_year' }, TODAY).against).toEqual({ from: '2025-11-25', to: '2025-12-01' })
    expect(parseRange({ range: '7d', compare: 'none' }, TODAY).against).toBeNull()
    expect(parseRange({ compare: 'bogus' }, TODAY).compare).toBe('previous')
    expect(yearBefore('2028-02-29')).toBe('2027-02-28')
    expect(compareLabel(parseRange({ range: '7d', compare: 'last_year' }, TODAY))).toBe('vs. Nov. 25 to Dec. 1, 2025')
    expect(compareLabel(parseRange({ range: '7d' }, TODAY))).toBe('vs. Nov. 18 to Nov. 24')
  })
  it('gives the address back, and charts hours, days, weeks or months', () => {
    expect(rangeParams(parseRange({ from: '2026-11-03', to: '2026-11-09', compare: 'none' }, TODAY))).toEqual({ from: '2026-11-03', to: '2026-11-09', compare: 'none' })
    expect(rangeParams(parseRange({ range: '28d' }, TODAY))).toEqual({ range: '28d' })
    expect([1, 2, 92, 93, 400, 401].map(grainOf)).toEqual(['hour', 'day', 'day', 'week', 'week', 'month'])
    expect(bucketsOf('2026-12-01', '2026-12-01', 'hour').map((b) => b.label).slice(0, 13)).toEqual(['12a', '1a', '2a', '3a', '4a', '5a', '6a', '7a', '8a', '9a', '10a', '11a', 'Noon'])
    expect(bucketsOf('2026-11-01', '2026-11-14', 'week').map((b) => b.key)).toEqual(['2026-11-01', '2026-11-08'])
    expect(bucketsOf('2026-01-15', '2026-03-02', 'month').map((b) => b.label)).toEqual(['Jan. 26', 'Feb. 26', 'March 26'])
  })
})

describe('the address', () => {
  it('keeps only the screens’ own short string parameters', () => {
    expect(screenParamsOf({ range: '7d', tab: ['authors', 'x'], evil: 'x', section: 5, by: 'a'.repeat(41) })).toEqual({ range: '7d', tab: 'authors' })
  })
  it('changes one choice and keeps the rest; a new range drops the old form', () => {
    expect(hrefWith('/admin/analytics', { from: '2026-11-01', to: '2026-11-02', tab: 'authors' }, { range: '7d' })).toBe('/admin/analytics?range=7d&tab=authors')
    expect(hrefWith('/admin/analytics', { range: '7d', tab: 'authors' }, { tab: null, from: '2026-11-01', to: '2026-11-02' })).toBe('/admin/analytics?from=2026-11-01&to=2026-11-02')
    expect(hrefWith('/admin/analytics', {}, {})).toBe('/admin/analytics')
  })
})

const row = (over: Partial<ContentDayRow> & Pick<ContentDayRow, 'contentType' | 'contentId'>): ContentDayRow => ({
  views: 0, uniques: 0, qualityViews: 0, attentionViews: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0, scrollPctSum: 0, engagedReads: 0, audioStarts: 0,
  audioCompletes: 0, videoStarts: 0, videoCompletes: 0, appealsSeen: 0, appealsClicked: 0, supportSessions: 0, sessionViews: 0, recirculated: 0, ...over,
})
const site = (dimension: SiteDayRow['dimension'], value: string, over: Partial<SiteDayRow>): SiteDayRow => ({
  dimension, value, views: 0, uniques: 0, sessions: 0, recirculated: 0, qualityViews: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0, ...over,
})
const visit = (id: number, dimension: ContentVisitRow['dimension'], value: string, over: Partial<ContentVisitRow> = {}, contentType: ContentVisitRow['contentType'] = 'post'): ContentVisitRow => ({
  contentType, contentId: id, dimension, value, views: 0, qualityViews: 0, uniques: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0, ...over,
})
const info = (over: Partial<ContentInfo>): ContentInfo => ({ title: 'A story', href: '/a', adminHref: '/admin/collections/posts/1', kind: 'story', format: 'web', publishedDay: '2026-12-01', section: null, authors: [], topics: [], ...over })

const content = [
  row({ contentType: 'post', contentId: 1, views: 100, uniques: 80, qualityViews: 40, attentionViews: 90, readSeconds: 6000, scrollPctSum: 5400 }),
  row({ contentType: 'post', contentId: 2, views: 40, uniques: 30, qualityViews: 30, attentionViews: 40, readSeconds: 400, listenSeconds: 3000, audioStarts: 30, audioCompletes: 3 }),
  row({ contentType: 'clip', contentId: 7, views: 5, uniques: 5, watchSeconds: 300, videoStarts: 5, videoCompletes: 4 }),
]
const infos = new Map<ContentKey, ContentInfo>([
  ['post:1', info({ title: 'Story one', section: { id: 3, title: 'Local news' }, authors: [{ id: 9, name: 'Jennie' }], topics: [{ id: 20, title: 'Water' }] })],
  ['post:2', info({ title: 'Episode two', kind: 'episode', format: 'audio', section: { id: 4, title: 'Arts' }, authors: [{ id: 9, name: 'Jennie' }, { id: 10, name: 'Henry' }] })],
  ['clip:7', info({ title: 'Clip', kind: 'clip', format: null, href: '/video/clip', publishedDay: null })],
])
const rows: RangeRows = {
  content,
  pages: [],
  site: [
    site('total', 'all', { views: 300, uniques: 200, sessions: 150, recirculated: 120, qualityViews: 75, readSeconds: 9000, listenSeconds: 3000, watchSeconds: 300 }),
    site('source', 'search', { views: 200 }),
    site('source', 'direct', { views: 100 }),
    site('region', 'pensacola', { views: 150 }),
    site('region', 'us', { views: 100 }),
    site('region', 'world', { views: 50 }),
    site('length', 'medium', { views: 90 }),
    site('length', 'none', { views: 60 }),
    site('length', 'long', { views: 10 }),
    site('referrer', 'google.com', { views: 180, sessions: 90, uniques: 85, readSeconds: 1200 }),
  ],
  series: [
    { bucket: '2026-11-30', dimension: 'total', value: 'all', readSeconds: 600, listenSeconds: 120, watchSeconds: 0 },
    { bucket: '2026-11-30', dimension: 'source', value: 'search', readSeconds: 600, listenSeconds: 0, watchSeconds: 0 },
    { bucket: '2026-11-30', dimension: 'source', value: 'ai', readSeconds: 0, listenSeconds: 120, watchSeconds: 0 },
    { bucket: '2026-12-01', dimension: 'total', value: 'all', readSeconds: 60, listenSeconds: 0, watchSeconds: 0 },
  ],
  hasChartbeat: false,
  daysWithData: 2,
}

describe('the figures', () => {
  it('makes the six tiles from the site total, with uniques counted once when PostHog was asked', () => {
    const { figures, uniquesSummed } = figuresOf(rows, content, noFilter, { value: 180, summed: false })
    expect(figures).toEqual({ pageviews: 300, quality: 0.25, uniques: 180, avgEngaged: 30, recirculation: 0.4, readingMinutes: 150 })
    expect(uniquesSummed).toBe(false)
    expect(figuresOf(rows, content, noFilter, null).figures.uniques).toBe(200)
    const tiles = tilesOf(figures, { ...figures, pageviews: 200, avgEngaged: 40, uniques: 9 }, { uniquesSummed: false, beforeViews: 200 })
    expect(tiles.map((t) => [t.label, t.value, t.change?.text ?? null, t.change?.direction ?? null])).toEqual([
      ['Pageviews', '300', '50%', 'up'],
      ['Quality views', '25%', '0%', 'same'],
      ['Uniques', '180', '1900%', 'up'],
      ['Avg. engaged time', '0:30', '25%', 'down'],
      ['Recirculation', '40%', '0%', 'same'],
      ['Reading minutes', '150', '0%', 'same'],
    ])
  })
  it('shows a small count as words, and does not compare with a period of fewer than 10 views', () => {
    const { figures } = figuresOf({ ...emptyRows(), site: [site('total', 'all', { views: 7, uniques: 4 })] }, [], noFilter, null)
    const tiles = tilesOf(figures, figures, { uniquesSummed: true, beforeViews: 7 })
    expect(tiles[0]).toMatchObject({ value: 'fewer than 10', change: null })
    expect(tiles[2]).toMatchObject({ value: 'fewer than 10', note: 'Sum of daily uniques' })
    expect(changeOf(5, 0)).toBeNull()
    expect(changeOf(null, 3)).toBeNull()
  })
  it('under a section or author filter, counts only those stories, their own visits and their own recirculation', () => {
    const byAuthor = filterContent(content, infos, { section: null, author: 10 })
    expect(byAuthor.map((r) => r.contentId)).toEqual([2])
    expect(filterContent(content, infos, { section: 3, author: null }).map((r) => r.contentId)).toEqual([1])
    const { figures, uniquesSummed } = figuresOf(rows, byAuthor, { section: null, author: 10 }, null)
    // No views in a visit (Chartbeat's days, or none stored): no recirculation, never the site's.
    expect(figures).toMatchObject({ pageviews: 40, uniques: 30, recirculation: null, avgEngaged: 10 })
    expect(uniquesSummed).toBe(true)
    const withVisits = [{ ...byAuthor[0]!, sessionViews: 32, recirculated: 8 }]
    expect(figuresOf(rows, withVisits, { section: null, author: 10 }, null).figures.recirculation).toBe(0.25)
    const visits = [
      visit(2, 'source', 'social', { views: 30 }),
      visit(2, 'source', 'direct', { views: 10 }),
      visit(2, 'device', 'mobile', { views: 40 }),
      visit(2, 'region', 'world', { views: 4 }),
      visit(2, 'region', 'okaloosa', { views: 36 }),
    ]
    const b = breakdownsOf(rows, byAuthor, { section: null, author: 10 }, () => 'short', visits)
    expect(b.find((x) => x.key === 'source')!.rows.map((r) => [r.label, r.share])).toEqual([
      ['Social', 0.75],
      ['Direct', 0.25],
    ])
    expect(b.find((x) => x.key === 'region')!.rows.map((r) => [r.label, r.share])).toEqual([
      ['Okaloosa', 0.9],
      ['Out of state', 0.1],
    ])
    expect(b.find((x) => x.key === 'device')!.rows.map((r) => r.label)).toEqual(['Mobile', 'Tablet'])
    expect(b.find((x) => x.key === 'frequency')!.empty).toBe('No visits to these stories in this range.')
    expect(b.find((x) => x.key === 'length')!.rows).toEqual([{ value: 'short', label: 'Short', share: 1 }])
  })
  it('breaks the visits down by share, folding the US and the world into out of state', () => {
    const b = breakdownsOf(rows, content, noFilter, () => null)
    expect(b.map((x) => x.title)).toEqual(['How often they visit', 'Where they came from', 'Where they are', 'Device', 'Story length', 'Format'])
    expect(b.find((x) => x.key === 'region')!.rows.map((r) => [r.label, r.share])).toEqual([
      ['Pensacola area', 0.5],
      ['Out of state', 0.5],
    ])
    expect(b.find((x) => x.key === 'length')!.rows.map((r) => r.label)).toEqual(['Medium', 'Long'])
    expect(b.find((x) => x.key === 'format')!.rows.map((r) => Math.round(r.share * 100))).toEqual([73, 24, 2])
    expect(b.find((x) => x.key === 'frequency')!.empty).toBe('No visits in this range.')
  })
})

describe('the chart', () => {
  it('stacks minutes by format or source per bucket, AI with links', () => {
    const byFormat = chartOf(rows, '2026-11-30', '2026-12-01', 'day', 'format')
    expect(byFormat.buckets.map((b) => b.values)).toEqual([
      [10, 2, 0],
      [1, 0, 0],
    ])
    const bySource = chartOf(rows, '2026-11-30', '2026-12-01', 'day', 'source')
    expect(bySource.series.map((s) => s.label)).toEqual(['Internal', 'Search', 'Social', 'Direct', 'Email', 'Links and AI'])
    expect(bySource.buckets[0]!.values).toEqual([0, 10, 0, 0, 0, 2])
    expect(bySource.max).toBe(12)
  })
  it('draws a filtered chart from the stories’ own days, by format and by their visits’ source', () => {
    // As `load.ts` builds it: the stored days' points (one per chunk of ids, so a day can repeat) and today's live ones.
    const p = (bucket: string, dimension: 'total' | 'source', value: string, read: number, listen = 0, watch = 0) => ({ bucket, dimension, value, readSeconds: read, listenSeconds: listen, watchSeconds: watch })
    const series = [
      p('2026-11-30', 'total', 'all', 60),
      p('2026-11-30', 'total', 'all', 60, 120),
      p('2026-12-01', 'total', 'all', 0, 0, 30),
      p('2026-11-30', 'source', 'social', 180, 60),
      p('2026-12-01', 'source', 'ai', 30),
    ]
    expect(chartOf({ ...rows, series }, '2026-11-30', '2026-12-01', 'day', 'format').buckets.map((b) => b.values)).toEqual([
      [2, 2, 0],
      [0, 0, 0.5],
    ])
    expect(chartOf({ ...rows, series }, '2026-11-30', '2026-12-01', 'day', 'source').buckets.map((b) => b.values)).toEqual([
      [0, 0, 4, 0, 0, 0],
      [0, 0, 0, 0, 0, 0.5],
    ])
  })
  it('rounds the scale', () => {
    expect(niceScale(27)).toEqual({ top: 40, ticks: [0, 10, 20, 30, 40] })
    expect(niceScale(0).top).toBe(4)
  })
  it('asks PostHog for one day by hour and by the visit’s source, only for checked ids under a filter', () => {
    const q = hourlyQuery('2026-12-01', 'production')
    expect(q).toContain("toTimeZone(timestamp, 'America/Chicago')")
    expect(q).toContain('session.$entry_referring_domain')
    expect(hourlyQuery('2026-12-01', 'production', [12, 13])).toContain("properties.content_id in ('12', '13')")
    expect(hourlyQuery('2026-12-01', 'production', [])).toContain('and false')
    expect(() => hourlyQuery("2026-12-01'", 'production')).toThrow()
    const points = shapeHourly([
      [9, 'www.google.com', null, null, 120, 0, 0],
      [9, null, 'email', null, 0, 60, 0],
      [24, 'x', null, null, 1, 1, 1],
    ])
    expect(points.filter((p) => p.dimension === 'total')).toEqual([{ bucket: '9', dimension: 'total', value: 'all', readSeconds: 120, listenSeconds: 60, watchSeconds: 0 }])
    expect(points.filter((p) => p.dimension === 'source').map((p) => p.value)).toEqual(['search', 'email'])
  })
})

describe('the table', () => {
  it('lists stories by attention with their chip, meta, completion and flags', () => {
    const t = tableOf('stories', 'all', content, rows.site, infos, (d) => d)
    expect(t.map((r) => [r.title, r.chip, Math.round(r.attention.seconds / 60)])).toEqual([
      ['Story one', 'Read', 100],
      ['Episode two', 'Listen', 57],
      ['Clip', 'Watch', 5],
    ])
    expect(t[0]).toMatchObject({ meta: 'Jennie · 2026-12-01', avgEngaged: 60, flags: [] })
    expect(t[1]).toMatchObject({ completion: '10% heard', flags: ['Few finish'] })
    expect(t[2]).toMatchObject({ meta: 'Short video', completion: null })
    expect(tableOf('stories', 'listen', content, rows.site, infos, (d) => d).map((r) => r.title)).toEqual(['Episode two'])
    expect(tableOf('stories', 'watch', content, rows.site, infos, (d) => d).map((r) => r.title)).toEqual(['Clip'])
  })
  it('adds up sections, authors (a shared story counts for each) and topics, and lists referring sites', () => {
    expect(tableOf('authors', 'all', content, rows.site, infos, (d) => d).map((r) => [r.title, r.views])).toEqual([
      ['Jennie', 140],
      ['Henry', 40],
    ])
    expect(tableOf('sections', 'all', content, rows.site, infos, (d) => d).map((r) => r.title)).toEqual(['Local news', 'Arts'])
    expect(tableOf('topics', 'all', content, rows.site, infos, (d) => d).map((r) => r.title)).toEqual(['Water'])
    expect(tableOf('referrers', 'all', content, rows.site, infos, (d) => d)[0]).toMatchObject({ title: 'google.com', views: 180, visits: 90 })
  })
  it('flags only with 25 views, against the range’s average', () => {
    const r = { views: 24, readSeconds: 0, attentionViews: 24, scrollPctSum: 0, audioStarts: 0, audioCompletes: 0 }
    expect(flagsOf(r, 30, true)).toEqual([])
    expect(flagsOf({ ...r, views: 25, attentionViews: 25, readSeconds: 25 * 10, scrollPctSum: 25 * 20 }, 30, true)).toEqual(['Low engagement', 'Shallow scroll'])
    expect(completionOf({ audioStarts: 9, audioCompletes: 9, videoStarts: 10, videoCompletes: 5 })).toBe('50% watched')
    expect(fmtDuration(3725)).toBe('1:02:05')
  })
  it('flags social, search and mobile against the site’s share in the range, only with 25 views and 10 behind the difference', () => {
    // The site: 1,000 views with a source, 100 from social (10%) and 400 from search (40%); 1,000 with a device, 600 on a phone.
    const others = [visit(9, 'source', 'social', { views: 30 }), visit(9, 'source', 'search', { views: 360 }), visit(9, 'source', 'direct', { views: 310 }), visit(9, 'device', 'mobile', { views: 600 - 20 }), visit(9, 'device', 'desktop', { views: 400 - 280 })]
    const story = [visit(1, 'source', 'social', { views: 70 }), visit(1, 'source', 'search', { views: 40 }), visit(1, 'source', 'direct', { views: 190 }), visit(1, 'device', 'mobile', { views: 20 }), visit(1, 'device', 'desktop', { views: 280 })]
    const mix = mixOf([...others, ...story])
    expect(mix.site).toEqual({ views: 1000, social: 100, search: 400, deviceViews: 1000, mobile: 600 })
    expect(shareFlagsOf(mix.byContent.get('post:1'), mix.site)).toEqual(['High social', 'Low search', 'Low mobile'])
    // 24 views: no flag. 30 views and no social: the site's 10% would be 3 views, too few to call it low.
    expect(shareFlagsOf({ views: 24, social: 20, search: 0, deviceViews: 24, mobile: 0 }, mix.site)).toEqual([])
    expect(shareFlagsOf({ views: 30, social: 0, search: 12, deviceViews: 0, mobile: 0 }, mix.site)).toEqual([])
    // High needs 10 views from that source: 9 of 30 is 30%, three times the site's, and still not flagged.
    expect(shareFlagsOf({ views: 30, social: 9, search: 12, deviceViews: 0, mobile: 0 }, mix.site)).toEqual([])
    expect(shareFlagsOf(undefined, mix.site)).toEqual([])
    // On the Stories tab, after the engagement flags.
    const t = tableOf('stories', 'all', content, rows.site, infos, (d) => d, mix)
    expect(t.find((r) => r.key === 'post:1')!.flags).toEqual(['High social', 'Low search', 'Low mobile'])
  })
  it('lists pages beside the stories, marked Page, reading only, with engagement and share flags but never under another tab', () => {
    const page = (pageKind: PageDayRow['pageKind'], pageId: string, dimension: PageDayRow['dimension'], value: string, v: Partial<PageDayRow>): PageDayRow => ({
      pageKind, pageId, dimension, value, views: 0, uniques: 0, qualityViews: 0, attentionViews: 0, readSeconds: 0, scrollPctSum: 0, supportSessions: 0, appealsSeen: 0, appealsClicked: 0, ...v,
    })
    const home = page('home', '3', 'total', 'all', { views: 300, uniques: 160, qualityViews: 80, attentionViews: 290, readSeconds: 300 * 2, scrollPctSum: 290 * 5 })
    const pageInfo = new Map<PageKey, PageInfo>([['page:home:3', { title: 'Homepage', href: '/', adminHref: '/admin/collections/pages/3', label: 'Front page' }]])
    // The site: every story's and page's views together; the home page has almost no social.
    const mix = mixOf([visit(1, 'source', 'social', { views: 100 }), visit(1, 'source', 'direct', { views: 100 })], [page('home', '3', 'source', 'direct', { views: 290 }), page('home', '3', 'source', 'social', { views: 10 })])
    const t = tableOf('stories', 'all', content, rows.site, infos, (d) => d, { byContent: mix.byContent, site: mix.site }, { rows: [home], info: pageInfo })
    const r = t.find((x) => x.key === 'page:home:3')!
    expect(r).toMatchObject({ title: 'Homepage', chip: 'Page', meta: 'Front page', views: 300, completion: null, href: '/' })
    expect(r.attention).toEqual({ seconds: 600, readSeconds: 600, listenSeconds: 0, watchSeconds: 0 })
    // 2 seconds a view against the stories' 50: low engagement; no scroll flag on a page; social 3% against the site's 22%.
    expect(r.flags).toEqual(['Low engagement', 'Low social'])
    expect(tableOf('stories', 'read', content, rows.site, infos, (d) => d, null, { rows: [home], info: pageInfo }).some((x) => x.chip === 'Page')).toBe(true)
    expect(tableOf('stories', 'listen', content, rows.site, infos, (d) => d, null, { rows: [home], info: pageInfo }).some((x) => x.chip === 'Page')).toBe(false)
    for (const tab of ['sections', 'authors', 'topics'] as const) expect(tableOf(tab, 'all', content, rows.site, infos, (d) => d, null, { rows: [home], info: pageInfo }).some((x) => x.chip === 'Page')).toBe(false)
  })
  it('lists a filter’s referring sites from its stories’ visit rows, with quality views and no visit count', () => {
    const refs = referrerRowsOf([
      visit(1, 'referrer', 'facebook.com', { views: 40, qualityViews: 20, uniques: 35, readSeconds: 600 }),
      visit(2, 'referrer', 'facebook.com', { views: 10, qualityViews: 4, uniques: 9 }),
      visit(2, 'referrer', 'other', { views: 3 }),
      visit(2, 'source', 'social', { views: 50 }),
    ])
    const t = tableOf('referrers', 'all', content, refs, infos, (d) => d)
    expect(t.map((r) => [r.title, r.views, r.qualityViews, r.uniques, r.visits])).toEqual([
      ['facebook.com', 50, 24, 44, undefined],
      ['Other sites', 3, 0, 0, undefined],
    ])
    expect(tableCsv('referrers', t, 'Range').split('\r\n')[1]).toBe('facebook.com,10,10,0,0,50,24,44,0:12,,,')
  })
  it('writes CSV with small counts as words, formulas as text and the definitions under it', () => {
    const t = tableOf('stories', 'all', [...content, row({ contentType: 'post', contentId: 3, views: 3, readSeconds: 60 })], rows.site, new Map([...infos, ['post:3', info({ title: '=HYPERLINK("x")' })]]), (d) => d)
    const csv = tableCsv('stories', t, 'Range')
    expect(csv.split('\r\n')[0]).toBe('Storie,Attention minutes,Reading minutes,Listening minutes,Watching minutes,Views,Quality views,Uniques (sum of days),Avg. engaged time,Completion,Flags,Address')
    expect(csv).toContain(`"'=HYPERLINK(""x"")",1,1,0,0,fewer than 10`)
    expect(csv).toContain('Counts only visitors who did not decline analytics.')
  })
})

describe('merging the stored days with today', () => {
  it('adds content and site rows and keeps both days’ chart points', () => {
    const today = rowsOfDay('2026-12-02', [row({ contentType: 'post', contentId: 1, views: 5, readSeconds: 60 })], [site('total', 'all', { views: 5, readSeconds: 60 }), site('device', 'mobile', { views: 5 })])
    const m = mergeRows(rows, today)
    expect(m.content.find((r) => r.contentId === 1)).toMatchObject({ views: 105, readSeconds: 6060 })
    expect(m.site.find((r) => r.dimension === 'total')).toMatchObject({ views: 305 })
    expect(m.series.filter((p) => p.bucket === '2026-12-02')).toHaveLength(1)
    expect(m.daysWithData).toBe(3)
  })
})

describe('the PostHog reader', () => {
  it('is not set up without a key and a numeric project', () => {
    expect(posthogReadConfig({})).toBeNull()
    expect(posthogReadConfig({ POSTHOG_PERSONAL_API_KEY: 'phx_x', POSTHOG_PROJECT_ID: 'abc' })).toBeNull()
    expect(posthogReadConfig({ POSTHOG_PERSONAL_API_KEY: ' phx_x ', POSTHOG_PROJECT_ID: '768664' })).toEqual({ key: 'phx_x', projectId: '768664' })
  })
  it('sends the key as a bearer header and returns the rows', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ results: [[1, 2]] }) }))
    expect(await runHogQL({ key: 'phx_x', projectId: '768664' }, 'select 1', fetchImpl)).toEqual([[1, 2]])
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://us.posthog.com/api/projects/768664/query/')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer phx_x')
  })
  it('reports a failure by its status only, never the body', async () => {
    const fetchImpl = vi.fn(async () => ({ ok: false, status: 403, json: async () => ({ detail: 'secret detail' }) }))
    await expect(runHogQL({ key: 'phx_x', projectId: '1' }, 'select 1', fetchImpl)).rejects.toThrow('PostHog returned an error (403).')
  })
})

describe('who sees the Analytics screens', () => {
  it('is any staff role, and nobody without one', () => {
    for (const roles of [['editor'], ['sponsorship'], ['membership'], ['publisher'], ['administrator']]) expect(canSeeAudience({ roles })).toBe(true)
    expect(canSeeAudience({ roles: [] })).toBe(false)
    expect(canSeeAudience(null)).toBe(false)
    expect(pruneNav(ADMIN_NAV, (kind) => kind === 'view').map((g) => g.label)).toEqual(['Analytics'])
  })
})
