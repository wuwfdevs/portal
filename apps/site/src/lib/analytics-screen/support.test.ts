import { describe, expect, it } from 'vitest'

import { currentHref, type NavNode } from '@/lib/admin-nav'
import type { ContentDayRow, PageDayRow, SupportDayRow } from '@/lib/analytics-rollup/shape'
import type { SupportDay } from '@/lib/analytics-rollup/store'

import type { ContentInfo, ContentKey, PageInfo, PageKey } from './report'
import {
  fmtPerThousand,
  rateGroupsOf,
  supportChartOf,
  supportCsv,
  supportTableOf,
  supportTilesOf,
  surgeDaysOf,
  surgePanelOf,
  totalsOf,
  weekdayUsualOf,
  whoClicksOf,
  withSurge,
  type SupportTotals,
} from './support'

const row = (dimension: SupportDayRow['dimension'], value: string, v: Partial<SupportDayRow> = {}): SupportDayRow => ({
  dimension,
  value,
  appealsSeen: 0,
  appealsClicked: 0,
  giveVisits: 0,
  formClicks: 0,
  sessions: 0,
  ...v,
})
const day = (d: string, formClicks: number, v: Partial<SupportDay> = {}): SupportDay => ({
  day: d,
  appealsSeen: 100,
  appealsClicked: 10,
  giveVisits: 20,
  formClicks,
  sessions: 500,
  trailingMean: null,
  historyDays: 0,
  surge: false,
  ...v,
})
const content = (id: number, v: Partial<ContentDayRow> = {}): ContentDayRow => ({
  contentType: 'post', contentId: id, views: 0, uniques: 0, qualityViews: 0, attentionViews: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0,
  scrollPctSum: 0, engagedReads: 0, audioStarts: 0, audioCompletes: 0, videoStarts: 0, videoCompletes: 0, appealsSeen: 0, appealsClicked: 0, supportSessions: 0, sessionViews: 0, recirculated: 0,
  ...v,
})
const info = new Map<ContentKey, ContentInfo>([
  [
    'post:1',
    { title: 'Bridge reopens', href: '/local/2026-11-17/bridge', adminHref: '/admin/collections/posts/1', kind: 'story', format: 'text', publishedDay: '2026-11-17', section: { id: 1, title: 'Local' }, authors: [{ id: 3, name: 'Jo Reporter' }], topics: [] },
  ],
])
const label = (d: string) => d

describe('the support funnel', () => {
  const totals: SupportTotals = { appealsSeen: 1200, appealsClicked: 30, giveVisits: 80, formClicks: 25, monthly: 10, choices: 25 }
  it('sums the range and reads the monthly share from the choice breakdown', () => {
    const t = totalsOf([
      row('total', 'all', { appealsSeen: 600, formClicks: 12 }),
      row('total', 'all', { appealsSeen: 600, formClicks: 13 }),
      row('choice', 'monthly', { formClicks: 10 }),
      row('choice', 'once', { formClicks: 14 }),
      row('choice', 'unknown', { formClicks: 1 }),
    ])
    expect(t).toMatchObject({ appealsSeen: 1200, formClicks: 25, monthly: 10, choices: 24 })
  })
  it('shows five tiles, a rate only from 500 appeals seen, counts under 10 as words and never compares them', () => {
    const tiles = supportTilesOf(totals, { ...totals, appealsSeen: 1000, formClicks: 8, monthly: 5, choices: 20 })
    expect(tiles.map((t) => t.label)).toEqual(['Appeals seen', 'Appeal clicks', 'Give page visits', 'Clicks to donation form', 'Choosing monthly'])
    expect(tiles[0]).toMatchObject({ value: '1,200', change: { text: '20%', direction: 'up' } })
    expect(tiles[1]!.note).toBe('2.5% of appeals seen')
    expect(tiles[3]!.change).toBeNull() // the comparison had fewer than 10
    expect(tiles[4]).toMatchObject({ value: '40%', change: { text: '15 pts', direction: 'up' } })
    const few = supportTilesOf({ ...totals, appealsSeen: 499, formClicks: 4, choices: 4 }, null)
    expect(few[1]!.note).toBeNull()
    expect(few[3]!.value).toBe('fewer than 10')
    expect(few[4]).toMatchObject({ value: '—', note: 'Fewer than 10 clicks with a choice' })
  })
})

describe('the daily chart and surges', () => {
  // Seven days of 4 clicks before the range, then a range of three days with a surge in the middle.
  const history = Array.from({ length: 7 }, (_, i) => day(`2026-11-0${i + 1}`, 4))
  const range = [day('2026-11-08', 5), day('2026-11-09', 12, { surge: true, trailingMean: 4 }), day('2026-11-10', 3)]
  it('draws each day with its 28-day usual from the days before it and marks surge days', () => {
    const c = supportChartOf([...history, ...range], '2026-11-08', '2026-11-10', 'form')
    expect(c.grain).toBe('day')
    expect(c.bars.map((b) => [b.value, b.usual === null ? null : Math.round(b.usual * 100) / 100, b.surges])).toEqual([
      [5, 4, []],
      [12, 4.13, ['2026-11-09']],
      [3, 5, []],
    ])
    expect(c.max).toBe(12)
  })
  it('counts appeal clicks with no surge marks, and a day with no row as 0', () => {
    const c = supportChartOf(range, '2026-11-08', '2026-11-11', 'appeal')
    expect(c.bars.map((b) => b.value)).toEqual([10, 10, 10, 0])
    expect(c.bars.every((b) => b.surges.length === 0 && b.usual === null)).toBe(true) // and too little history for a usual
  })
  it('groups a long range by week, with no usual line, keeping the surge days', () => {
    const c = supportChartOf([day('2026-03-04', 15, { surge: true })], '2026-01-01', '2026-06-30', 'form')
    expect(c.grain).toBe('week')
    expect(c.bars.find((b) => b.surges.length)?.from).toBe('2026-03-01')
    expect(c.bars.every((b) => b.usual === null)).toBe(true)
  })
  it('lists the range’s surge days newest first and tests today live from the stored days', () => {
    expect(surgeDaysOf([...history, ...range, day('2026-11-20', 30, { surge: true })], '2026-11-08', '2026-11-10').map((d) => d.day)).toEqual(['2026-11-09'])
    const t = withSurge({ day: '2026-12-02', appealsSeen: 0, appealsClicked: 0, giveVisits: 0, formClicks: 11, sessions: 0 }, [4, 4, 4, 5, 5, 5, 5])
    expect(t).toMatchObject({ surge: true, historyDays: 7 })
    expect(withSurge({ ...t, formClicks: 11 }, [4, 4, 4]).surge).toBe(false) // a mean of three days says nothing
  })
})

describe('a surge day', () => {
  it('says how far above usual, lists what came before the clicks with its share, and hides small counts', () => {
    const p = surgePanelOf(
      day('2026-11-18', 21, { trailingMean: 5.8, surge: true }),
      {
        arrival: [row('arrival', 'email', { sessions: 5 }), row('arrival', 'internal', { sessions: 12 }), row('arrival', 'direct', { sessions: 3 })],
        content: [
          { contentType: 'post', contentId: 1, visits: 14 },
          { contentType: 'clip', contentId: 9, visits: 4 },
        ],
      },
      info,
      label,
    )
    expect(p.heading).toBe('Wednesday, Nov. 18: 21 clicks to the donation form')
    expect(p.usual).toBe('28-day usual: 5.8 a day · 3.6× usual · 15 more than usual')
    expect(p.content[0]).toMatchObject({ title: 'Bridge reopens', chip: 'Read', visits: '14', share: 0.7 })
    expect(p.content[1]).toMatchObject({ title: 'Clip 9 (no longer found)', visits: 'fewer than 10', share: null })
    expect(p.arrival.map((a) => [a.label, a.share])).toEqual([
      ['Internal', 0.6],
      ['Email', 0.25],
      ['Direct', 0.15],
    ])
  })
  it('names arrivals by network and newsletter, ranks pages with the content, and compares the day with its weekday', () => {
    const pageInfo = new Map<PageKey, PageInfo>([['page:home:3', { title: 'Homepage', href: '/', adminHref: '/admin/collections/pages/3', label: 'Front page' }]])
    const p = surgePanelOf(
      day('2026-11-17', 21, { trailingMean: 5.8, surge: true }),
      {
        arrival: [row('arrival', 'facebook', { sessions: 9 }), row('arrival', 'newsletter', { sessions: 3 })],
        content: [{ contentType: 'post', contentId: 1, visits: 11 }],
        pages: [
          { pageKind: 'home', pageId: '3', visits: 4 },
          { pageKind: 'page', pageId: '40', visits: 12 },
        ],
      },
      info,
      label,
      10,
      { pageInfo, weekdayUsual: { mean: 6, days: 4 } },
    )
    expect(p.weekday).toBe('Usual for a Tuesday: 6 · 15 more than expected')
    expect(p.content.map((c) => [c.title, c.chip, c.meta])).toEqual([
      ['Page (page 40)', 'Page', null],
      ['Bridge reopens', 'Read', 'Jo Reporter · 2026-11-17'],
      ['Homepage', 'Page', 'Front page'],
    ])
    expect(p.arrival.map((a) => a.label)).toEqual(['Facebook', 'Newsletter'])
  })
  it('makes a weekday usual from at least two of the four same weekdays before', () => {
    const days = [day('2026-11-10', 8), day('2026-11-03', 4), day('2026-11-16', 50), day('2026-10-20', 6)]
    expect(weekdayUsualOf(days, '2026-11-17')).toEqual({ mean: 6, days: 3 })
    expect(weekdayUsualOf([day('2026-11-10', 8)], '2026-11-17')).toBeNull()
  })
  it('shows no arrival shares from fewer than 10 visits', () => {
    expect(surgePanelOf(day('2026-11-18', 12), { arrival: [row('arrival', 'email', { sessions: 9 })], content: [] }, info, label).arrival).toEqual([])
  })
})

describe('content that led to support', () => {
  const rows = [
    content(1, { views: 800, appealsSeen: 300, appealsClicked: 4, supportSessions: 16 }),
    content(2, { views: 120, appealsSeen: 90, appealsClicked: 12, supportSessions: 2 }),
    content(3, { views: 5000 }),
  ]
  it('ranks by visits to the form or by appeal clicks, with a rate per 1,000 views only from 500 views', () => {
    const byForm = supportTableOf(rows, info, 'form', label)
    expect(byForm.map((r) => [r.key, r.perThousand])).toEqual([
      ['post:1', 20],
      ['post:2', null],
    ])
    expect(supportTableOf(rows, info, 'appeal', label).map((r) => r.key)).toEqual(['post:2', 'post:1'])
  })
  it('lists pages beside the content, marked Page, with the appeals seen on them', () => {
    const page = (pageKind: PageDayRow['pageKind'], pageId: string, v: Partial<PageDayRow>): PageDayRow => ({
      pageKind, pageId, dimension: 'total', value: 'all', views: 0, uniques: 0, qualityViews: 0, attentionViews: 0, readSeconds: 0, scrollPctSum: 0, supportSessions: 0, appealsSeen: 0, appealsClicked: 0, ...v,
    })
    const pageInfo = new Map<PageKey, PageInfo>([['page:home:3', { title: 'Homepage', href: '/', adminHref: '/admin/collections/pages/3', label: 'Front page' }]])
    const pages = [page('home', '3', { views: 4000, appealsSeen: 4300, appealsClicked: 96, supportSessions: 14 }), page('section', '9', { views: 10 })]
    const t = supportTableOf(rows, info, 'form', label, { rows: pages, info: pageInfo })
    expect(t.map((r) => [r.title, r.chip, r.meta, r.toForm])).toEqual([
      ['Bridge reopens', 'Read', 'Jo Reporter · 2026-11-17', 16],
      ['Homepage', 'Page', 'Front page', 14],
      ['Story 2 (no longer found)', null, null, 2],
    ])
    expect(t[1]).toMatchObject({ seen: 4300, clicked: 96, perThousand: 3.5 })
    expect(supportTableOf(rows, info, 'appeal', label, { rows: pages, info: pageInfo })[0]!.title).toBe('Homepage')
    expect(fmtPerThousand(5)).toBe('5.0')
    expect(fmtPerThousand(null)).toBe('—')
  })
  it('writes the CSV with small counts as words, formulas defused and the notes under it', () => {
    const csv = supportCsv(supportTableOf(rows, info, 'form', label), 'form', 'WUWF.org staging, Nov. 1 to Nov. 30, 2026 (Central time).')
    expect(csv.split('\r\n')[1]).toBe('Bridge reopens,800,300,fewer than 10,16,20,/local/2026-11-17/bridge')
    expect(csv).toContain('The site sees a click to the donation form, not the gift.')
  })
})

describe('appeal click rates', () => {
  it('gives a rate by place and format only from 500 appeals seen, then who clicks to give', () => {
    const g = rateGroupsOf([
      row('surface', 'home', { appealsSeen: 400, appealsClicked: 8 }),
      row('surface', 'story', { appealsSeen: 1000, appealsClicked: 20 }),
      row('surface', 'story', { appealsSeen: 1000, appealsClicked: 30 }),
      row('format', 'audio', { appealsSeen: 600, appealsClicked: 18 }),
    ])
    expect(g.map((x) => x.title)).toEqual(['Appeal click rate by place', 'Appeal click rate by format', 'Who clicks to give'])
    expect(g[0]!.rows).toEqual([
      { value: 'story', label: 'In a story', sub: '2,000 seen', rate: 0.025, held: null },
      { value: 'home', label: 'Home page', sub: '400 seen', rate: null, held: 'Under 500 seen' },
    ])
    expect(g[1]!.rows[0]).toMatchObject({ label: 'Audio stories and episodes', rate: 0.03 })
    expect(g[2]).toMatchObject({ rows: [], empty: 'No clicks to the donation form in this range.' })
  })
  it('shares the clicks to the form by visitor frequency, loyal first, only from 10 clicks in all', () => {
    const who = whoClicksOf([
      row('frequency', 'new', { formClicks: 2 }),
      row('frequency', 'loyal', { formClicks: 7 }),
      row('frequency', 'returning', { formClicks: 3 }),
      row('frequency', 'loyal', { formClicks: 0, appealsSeen: 40 }),
    ])
    expect(who.measure).toBe('share')
    expect(who.rows.map((r) => [r.label, r.sub, Math.round((r.rate ?? 0) * 100)])).toEqual([
      ['Loyal', 'fewer than 10 clicks', 58],
      ['Returning', 'fewer than 10 clicks', 25],
      ['New', 'fewer than 10 clicks', 17],
    ])
    const few = whoClicksOf([row('frequency', 'loyal', { formClicks: 4 }), row('frequency', 'new', { formClicks: 1 })])
    expect(few.rows.map((r) => [r.rate, r.held])).toEqual([
      [null, 'Fewer than 10 clicks in all'],
      [null, 'Fewer than 10 clicks in all'],
    ])
  })
})

describe('the sidebar on the Support screen', () => {
  it('marks Support as the current page, not Content as well', () => {
    const nodes: NavNode[] = [
      {
        type: 'group',
        label: 'Analytics',
        items: [
          { type: 'link', id: 'a', label: 'Content', href: '/admin/analytics' },
          { type: 'link', id: 'b', label: 'Support', href: '/admin/analytics/support' },
        ],
      },
    ]
    expect(currentHref(nodes, '/admin/analytics/support')).toBe('/admin/analytics/support')
    expect(currentHref(nodes, '/admin/analytics')).toBe('/admin/analytics')
    expect(currentHref(nodes, '/admin/collections/posts')).toBeNull()
  })
})
