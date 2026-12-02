// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import type { ContentDayRow, SiteDayRow, SupportDayRow } from '@/lib/analytics-rollup/shape'
import { earliestDay, formClicksBefore, readPostDays, readRange, readSupportDay, readSupportRange, replaceDay, rolledUpDays } from '@/lib/analytics-rollup/store'

// The Analytics daily tables end to end on a real database: a day is replaced whole (a rerun gives the same rows), the surge test reads the
// days before it, and a range reads PostHog's rows for a day that has them and Chartbeat's only for a day that does not, never both.
// The days are far in the past so they cannot meet anything else in the test database; the tables are cleared of them after.

const ENV = 'preview' as const
const D1 = '2003-03-01'
const D2 = '2003-03-02'

const content = (id: number, views: number, read: number): ContentDayRow => ({
  contentType: 'post', contentId: id, views, uniques: views, qualityViews: 0, attentionViews: views, readSeconds: read, listenSeconds: 0, watchSeconds: 0,
  scrollPctSum: 0, engagedReads: 0, audioStarts: 0, audioCompletes: 0, videoStarts: 0, videoCompletes: 0, appealsSeen: 0, appealsClicked: 0, supportSessions: 0,
})
const total = (views: number, read: number): SiteDayRow => ({ dimension: 'total', value: 'all', views, uniques: views, sessions: views, recirculated: 0, qualityViews: 0, readSeconds: read, listenSeconds: 0, watchSeconds: 0 })
const support = (clicks: number): SupportDayRow[] => [{ dimension: 'total', value: 'all', appealsSeen: 0, appealsClicked: 0, giveVisits: 0, formClicks: clicks, sessions: 0 }]

describe('the Analytics daily tables', () => {
  let payload: Payload
  const clear = () =>
    Promise.all(
      ['analytics_content_days', 'analytics_site_days', 'analytics_support_days'].map((t) =>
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

  it('reads chosen stories day by day, from the same chosen source per day', async () => {
    const days = await readPostDays(payload, ENV, D1, D2, [1, 999, -3])
    expect(days).toEqual([
      { day: D1, readSeconds: 120, listenSeconds: 0, watchSeconds: 0 },
      { day: D2, readSeconds: 400, listenSeconds: 0, watchSeconds: 0 },
    ])
    expect(await readPostDays(payload, ENV, D1, D2, [])).toEqual([])
    expect(await readPostDays(payload, ENV, D1, D2, [2])).toEqual([])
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
})
