// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { ContentDayRow, ContentVisitRow, PageDayRow, SiteDayRow, SupportDayRow } from '@/lib/analytics-rollup/shape'
import { earliestDay, formClicksBefore, readContentVisits, readPages, readPostSeries, readRange, readSupportDay, readSupportRange, replaceDay, rolledUpDays } from '@/lib/analytics-rollup/store'

// The Analytics daily tables end to end on a real database: a day is replaced whole (a rerun gives the same rows), the surge test reads the
// days before it, and a range reads PostHog's rows for a day that has them and Chartbeat's only for a day that does not, never both.
// The days are far in the past so they cannot meet anything else in the test database; the tables are cleared of them after.

const ENV = 'preview' as const
const D1 = '2003-03-01'
const D2 = '2003-03-02'

const content = (id: number, views: number, read: number): ContentDayRow => ({
  contentType: 'post', contentId: id, views, uniques: views, qualityViews: 0, attentionViews: views, readSeconds: read, listenSeconds: 0, watchSeconds: 0,
  scrollPctSum: 0, engagedReads: 0, audioStarts: 0, audioCompletes: 0, videoStarts: 0, videoCompletes: 0, appealsSeen: 0, appealsClicked: 0, supportSessions: 0, sessionViews: 0, recirculated: 0,
})
const total = (views: number, read: number): SiteDayRow => ({ dimension: 'total', value: 'all', views, uniques: views, sessions: views, recirculated: 0, qualityViews: 0, readSeconds: read, listenSeconds: 0, watchSeconds: 0 })
const visit = (id: number, dimension: ContentVisitRow['dimension'], value: string, views: number, read = 0): ContentVisitRow => ({
  contentType: 'post', contentId: id, dimension, value, views, qualityViews: 0, uniques: views, readSeconds: read, listenSeconds: 0, watchSeconds: 0,
})
const page = (pageKind: PageDayRow['pageKind'], pageId: string, dimension: PageDayRow['dimension'], value: string, v: Partial<PageDayRow> = {}): PageDayRow => ({
  pageKind, pageId, dimension, value, views: 0, uniques: 0, qualityViews: 0, attentionViews: 0, readSeconds: 0, scrollPctSum: 0, supportSessions: 0, appealsSeen: 0, appealsClicked: 0, ...v,
})
const support = (clicks: number): SupportDayRow[] => [{ dimension: 'total', value: 'all', appealsSeen: 0, appealsClicked: 0, giveVisits: 0, formClicks: clicks, sessions: 0 }]

describe('the Analytics daily tables', () => {
  let payload: Payload
  const clear = () =>
    Promise.all(
      ['analytics_content_days', 'analytics_site_days', 'analytics_support_days', 'analytics_content_visit_days', 'analytics_page_days'].map((t) =>
        (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<unknown> } }).drizzle.execute(
          sql`DELETE FROM ${sql.raw(t)} WHERE environment = ${ENV} AND day BETWEEN '2003-01-01'::date AND '2003-12-31'::date`,
        ),
      ),
    )
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await clear()
  })
  afterAll(async () => {
    await clear()
  })

  it('replaces a day whole, so running it again gives the same rows', async () => {
    await replaceDay(payload, { day: D1, environment: ENV, source: 'posthog', content: [content(1, 10, 100), content(2, 5, 50)], site: [total(15, 150)], support: support(1) })
    await replaceDay(payload, { day: D1, environment: ENV, source: 'posthog', content: [content(1, 12, 120)], site: [total(12, 120)], support: support(1) })
    const r = await readRange(payload, ENV, D1, D1)
    expect(r.content.map((c) => [c.contentId, c.views])).toEqual([[1, 12]])
    expect(r.site).toEqual([expect.objectContaining({ dimension: 'total', views: 12, readSeconds: 120 })])
    expect([...(await rolledUpDays(payload, ENV, D1, D2))]).toEqual([D1])
    expect(await earliestDay(payload, ENV)).toBe(D1)
  })

  it('reads PostHog for a day that has it and Chartbeat only for a day that does not', async () => {
    await replaceDay(payload, { day: D1, environment: ENV, source: 'chartbeat', content: [content(1, 500, 5000)], site: [total(900, 9000)] })
    await replaceDay(payload, { day: D2, environment: ENV, source: 'chartbeat', content: [content(1, 40, 400)], site: [total(60, 600)] })
    const r = await readRange(payload, ENV, D1, D2)
    expect(r.content.find((c) => c.contentId === 1)?.views).toBe(12 + 40)
    expect(r.site.find((s) => s.dimension === 'total')).toMatchObject({ views: 12 + 60, readSeconds: 120 + 600 })
    expect(r.hasChartbeat).toBe(true)
    expect(r.daysWithData).toBe(2)
    expect(r.series.map((p) => p.bucket).sort()).toEqual([D1, D2])
    // A Chartbeat run never counts as rolled up, so the backfill still fills that day from PostHog.
    expect([...(await rolledUpDays(payload, ENV, D1, D2))]).toEqual([D1])
  })

  it('reads chosen stories day by day: the total from the chosen source per day, by source from their visits', async () => {
    // D1 is PostHog's (story 1: 120 seconds), D2 Chartbeat's (400). Visits are PostHog's only, so D2 has none.
    await replaceDay(payload, {
      day: D1,
      environment: ENV,
      source: 'posthog',
      content: [content(1, 12, 120)],
      site: [total(12, 120)],
      support: support(1),
      visits: [visit(1, 'source', 'social', 8, 100), visit(1, 'source', 'direct', 4, 20), visit(2, 'source', 'search', 3, 30)],
    })
    const points = await readPostSeries(payload, ENV, D1, D2, [1, 999, -3])
    expect(points.map((p) => [p.day, p.dimension, p.value, p.readSeconds])).toEqual([
      [D1, 'source', 'direct', 20],
      [D1, 'source', 'social', 100],
      [D1, 'total', 'all', 120],
      [D2, 'total', 'all', 400],
    ])
    expect(await readPostSeries(payload, ENV, D1, D2, [])).toEqual([])
  })

  it('keeps each story’s visits and recirculation, replaced with its PostHog day and untouched by a Chartbeat run', async () => {
    await replaceDay(payload, {
      day: D1,
      environment: ENV,
      source: 'posthog',
      content: [{ ...content(1, 12, 120), sessionViews: 10, recirculated: 4 }],
      site: [total(12, 120)],
      support: support(1),
      visits: [visit(1, 'source', 'social', 8), visit(1, 'device', 'mobile', 12), visit(1, 'referrer', 'l.facebook.com', 8), visit(2, 'source', 'search', 3)],
    })
    await replaceDay(payload, { day: D2, environment: ENV, source: 'posthog', content: [content(1, 5, 50)], site: [total(5, 50)], support: support(1), visits: [visit(1, 'source', 'social', 5)] })
    // A Chartbeat run of D1 replaces Chartbeat's rows only: the PostHog visits stay.
    await replaceDay(payload, { day: D1, environment: ENV, source: 'chartbeat', content: [content(1, 500, 5000)], site: [total(900, 9000)] })

    expect((await readRange(payload, ENV, D1, D1)).content.find((c) => c.contentId === 1)).toMatchObject({ sessionViews: 10, recirculated: 4 })
    const all = await readContentVisits(payload, ENV, D1, D2, { dimensions: ['source', 'device'] })
    expect(all.map((v) => [v.contentId, v.dimension, v.value, v.views]).sort()).toEqual([
      [1, 'device', 'mobile', 12],
      [1, 'source', 'social', 13],
      [2, 'source', 'search', 3],
    ])
    const one = await readContentVisits(payload, ENV, D1, D2, { dimensions: ['referrer', 'source'], postIds: [1] })
    expect(one.map((v) => [v.dimension, v.value, v.views]).sort()).toEqual([
      ['referrer', 'l.facebook.com', 8],
      ['source', 'social', 13],
    ])
    expect(await readContentVisits(payload, ENV, D1, D2, { dimensions: ['source'], postIds: [] })).toEqual([])
    // Rerunning a day replaces its visits.
    await replaceDay(payload, { day: D2, environment: ENV, source: 'posthog', content: [content(1, 5, 50)], site: [total(5, 50)], support: support(1), visits: [] })
    expect((await readContentVisits(payload, ENV, D2, D2, { dimensions: ['source'] })).length).toBe(0)
  })

  it('flags a surge from the days before it once a week of them exists', async () => {
    for (let d = 1; d <= 8; d++) {
      const day = `2003-04-0${d}`
      await replaceDay(payload, { day, environment: ENV, source: 'posthog', content: [], site: [total(1, 0)], support: support(4) })
    }
    expect(await replaceDay(payload, { day: '2003-04-09', environment: ENV, source: 'posthog', content: [], site: [total(1, 0)], support: support(10) })).toEqual({ surge: true, trailingMean: 4 })
    expect(await replaceDay(payload, { day: '2003-04-09', environment: ENV, source: 'posthog', content: [], site: [total(1, 0)], support: support(9) })).toEqual({ surge: false, trailingMean: 4 })
    expect(await replaceDay(payload, { day: '2003-05-30', environment: ENV, source: 'posthog', content: [], site: [total(1, 0)], support: support(50) })).toEqual({ surge: false, trailingMean: null })
  })

  it('reads support for the Support screen: days with their surge test, breakdowns summed, and one day’s arrivals and content', async () => {
    // After the surge test above: eight days of 4 clicks (Apr. 1 to 8) and Apr. 9 with 9.
    await replaceDay(payload, {
      day: '2003-04-10',
      environment: ENV,
      source: 'posthog',
      content: [{ ...content(1, 50, 500), supportSessions: 7 }, { ...content(2, 20, 100), supportSessions: 0 }],
      site: [total(70, 600)],
      support: [
        ...support(12),
        { dimension: 'arrival', value: 'email', appealsSeen: 0, appealsClicked: 0, giveVisits: 0, formClicks: 8, sessions: 6 },
        { dimension: 'surface', value: 'story', appealsSeen: 40, appealsClicked: 2, giveVisits: 0, formClicks: 0, sessions: 0 },
      ],
    })
    const r = await readSupportRange(payload, ENV, '2003-04-08', '2003-04-10')
    expect(r.days.map((d) => [d.day, d.formClicks, d.surge])).toEqual([
      ['2003-04-08', 4, false],
      ['2003-04-09', 9, false],
      ['2003-04-10', 12, true],
    ])
    expect(r.days[2]!.trailingMean).toBeCloseTo(41 / 9)
    expect(r.rows.find((x) => x.dimension === 'total')?.formClicks).toBe(25)
    expect(r.rows.find((x) => x.dimension === 'surface')).toMatchObject({ value: 'story', appealsSeen: 40, appealsClicked: 2 })
    const one = await readSupportDay(payload, ENV, '2003-04-10')
    expect(one.arrival).toEqual([expect.objectContaining({ value: 'email', sessions: 6 })])
    expect(one.content).toEqual([{ contentType: 'post', contentId: 1, visits: 7 }])
    expect(await formClicksBefore(payload, ENV, '2003-04-10')).toEqual([4, 4, 4, 4, 4, 4, 4, 4, 9])
  })
  it('keeps pages in their own table: written and replaced with the PostHog day, summed over a range, untouched by Chartbeat, never content', async () => {
    const pages = [
      page('home', '3', 'total', 'all', { views: 40, readSeconds: 600, supportSessions: 2, appealsSeen: 20, appealsClicked: 1 }),
      page('home', '3', 'source', 'social', { views: 10 }),
      page('list', 'latest', 'total', 'all', { views: 5 }),
    ]
    await replaceDay(payload, { day: '2003-06-01', environment: ENV, source: 'posthog', content: [content(1, 10, 100)], site: [total(55, 700)], support: support(2), pages })
    await replaceDay(payload, { day: '2003-06-02', environment: ENV, source: 'posthog', content: [], site: [total(10, 10)], support: support(0), pages: [page('home', '3', 'total', 'all', { views: 10, readSeconds: 60 })] })
    // A rerun replaces the day's pages; a Chartbeat run leaves them be.
    await replaceDay(payload, { day: '2003-06-01', environment: ENV, source: 'posthog', content: [content(1, 10, 100)], site: [total(55, 700)], support: support(2), pages })
    await replaceDay(payload, { day: '2003-06-01', environment: ENV, source: 'chartbeat', content: [content(1, 900, 9000)], site: [total(900, 9000)] })
    const totals = await readPages(payload, ENV, '2003-06-01', '2003-06-02', ['total'])
    expect(totals.map((p) => [p.pageKind, p.pageId, p.views, p.readSeconds])).toEqual(
      expect.arrayContaining([
        ['home', '3', 50, 660],
        ['list', 'latest', 5, 0],
      ]),
    )
    expect(totals).toHaveLength(2)
    expect(await readPages(payload, ENV, '2003-06-01', '2003-06-02', ['source'])).toEqual([expect.objectContaining({ pageKind: 'home', value: 'social', views: 10 })])
    // No content row was made of a page.
    expect((await readRange(payload, ENV, '2003-06-01', '2003-06-02')).content.map((r) => r.contentId)).toEqual([1])
    const one = await readSupportDay(payload, ENV, '2003-06-01')
    expect(one.pages).toEqual([{ pageKind: 'home', pageId: '3', visits: 2 }])
  })
})
