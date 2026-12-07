// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

// Run outside Next, where `unstable_cache` has no cache to use: run it uncached.
vi.mock('next/cache', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/cache')>()),
  unstable_cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
}))

import type { ContentDayRow, SiteDayRow } from '@/lib/analytics-rollup/shape'
import { readPopularRows, replaceDay, storedDays } from '@/lib/analytics-rollup/store'
import { loadList } from '@/lib/section-data/load'

import { ensureTestSection } from '../helpers/section'

// "Most popular" end to end on a real database (`lib/popular`): the List reads the site's daily table for the deployment's environment (here
// `preview`: no VERCEL_ENV), a day's PostHog rows and never Chartbeat's beside them, ranks by weighted quality views, and then reads the records
// through access control with the List's own filter. A story under the floor, one published before the window, an unpublished one and an editor's
// left-out one never appear. The days are far ahead so they meet nothing else in the shared test database; their rows are cleared after.

const ENV = 'preview' as const
const D1 = '2099-06-01'
const D2 = '2099-06-02'
const D3 = '2099-06-03' // "yesterday": the clock below is the next afternoon
const NOW = new Date('2099-06-04T18:00:00.000Z')

const run = Date.now().toString(36)
let payload: Payload
const created: { collection: string; id: string | number }[] = []
const body = { root: { type: 'root', version: 1, direction: 'ltr', format: '', indent: 0, children: [{ type: 'paragraph', version: 1, direction: 'ltr', format: '', indent: 0, children: [{ type: 'text', version: 1, text: 'Body.', format: 0, mode: 'normal', style: '', detail: 0 }] }] } }

async function make<T extends { id: string | number }>(collection: string, data: Record<string, unknown>, draft = false): Promise<T> {
  const doc = (await payload.create({ collection: collection as never, data: data as never, overrideAccess: true, draft, context: { disableRevalidate: true, disableEmbedding: true } })) as unknown as T
  created.push({ collection, id: doc.id })
  return doc
}
const content = (id: number | string, views: number, qualityViews: number, read = 0): ContentDayRow => ({
  contentType: 'post', contentId: Number(id), views, uniques: views, qualityViews, attentionViews: views, readSeconds: read, listenSeconds: 0, watchSeconds: 0,
  scrollPctSum: 0, engagedReads: 0, audioStarts: 0, audioCompletes: 0, videoStarts: 0, videoCompletes: 0, appealsSeen: 0, appealsClicked: 0, supportSessions: 0, sessionViews: 0, recirculated: 0,
})
const total = (views: number): SiteDayRow => ({ dimension: 'total', value: 'all', views, uniques: views, sessions: views, recirculated: 0, qualityViews: 0, readSeconds: 0, listenSeconds: 0, watchSeconds: 0 })
const clear = () =>
  Promise.all(
    ['analytics_content_days', 'analytics_site_days', 'analytics_support_days', 'analytics_content_visit_days', 'analytics_page_days'].map((t) =>
      (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<unknown> } }).drizzle.execute(
        sql`DELETE FROM ${sql.raw(t)} WHERE environment = ${ENV} AND day BETWEEN '2099-05-01'::date AND '2099-07-31'::date`,
      ),
    ),
  )
const titles = (items: { title: string }[]) => items.map((i) => i.title.replace(` ${run}`, ''))
const popular = (extra: Record<string, unknown> = {}, days: 1 | 3 | 7 = 3, leaveOut: (string | number)[] = []) =>
  loadList({ source: 'stories', scope: 'latest', count: 6, popular: { days, leaveOut }, ...extra } as never)

describe('Most popular: the List read', () => {
  const s: Record<string, { id: string | number }> = {}
  let other: { id: string | number }

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    await clear()
    const section = await ensureTestSection(payload)
    other = await make('sections', { title: `Popular other ${run}`, slug: `popular-other-${run}` })
    const post = (key: string, publishedAt: string, extra: Record<string, unknown> = {}, draft = false) =>
      make(`posts`, { title: `${key} ${run}`, content: body, section, source: 'wuwf', publishedAt, _status: draft ? 'draft' : 'published', ...extra }, draft).then((d) => (s[key] = d))
    await post('Top', '2099-06-02T14:00:00.000Z')
    await post('Second', '2099-06-01T05:00:00.000Z', { section: other.id }) // the window's first minute, station time
    await post('Sad', '2099-06-02T15:00:00.000Z')
    await post('Old', '2099-06-01T04:59:00.000Z') // a minute before the window began
    await post('Quiet', '2099-06-02T16:00:00.000Z')
    await post('Unpublished', '2099-06-02T17:00:00.000Z', {}, true)

    // Top is read yesterday; Second had more readers two days ago (weighted less); Quiet is under the floor; Old and Unpublished are the most read of all.
    await replaceDay(payload, { day: D1, environment: ENV, source: 'posthog', site: [total(1000)], content: [content(s.Second!.id, 200, 120), content(s.Old!.id, 900, 800)] })
    // Chartbeat's row for a day PostHog has is never read beside it.
    await replaceDay(payload, { day: D1, environment: ENV, source: 'chartbeat', site: [total(5000)], content: [content(s.Quiet!.id, 5000, 0, 99999)] })
    await replaceDay(payload, { day: D2, environment: ENV, source: 'posthog', site: [total(1000)], content: [content(s.Sad!.id, 100, 70), content(s.Unpublished!.id, 900, 800)] })
    await replaceDay(payload, { day: D3, environment: ENV, source: 'posthog', site: [total(1000)], content: [content(s.Top!.id, 100, 80), content(s.Quiet!.id, 20, 20), content(s.Sad!.id, 10, 5)] })

    vi.useFakeTimers({ toFake: ['Date'], now: NOW })
  }, 60_000)

  afterAll(async () => {
    vi.useRealTimers()
    await clear()
    for (const { collection, id } of created.reverse()) await payload.delete({ collection: collection as never, id, overrideAccess: true, context: { disableRevalidate: true } }).catch(() => undefined)
  })

  it('reads one source per day, PostHog over Chartbeat, and says which days the table holds', async () => {
    const rows = await readPopularRows(payload, ENV, D1, D3, 'post')
    expect(rows.filter((r) => r.contentId === Number(s.Quiet!.id)).map((r) => [r.day, r.views])).toEqual([[D3, 20]])
    expect([...(await storedDays(payload, ENV, D2, D3))].sort()).toEqual([D2, D3])
  })

  it('ranks by weighted quality views, leaving out what is under the floor, published before the window, or not published', async () => {
    // Top 80 (yesterday) > Second 120 × 0.49 = 58.8 and Sad 70 × 0.7 + 5 = 54.
    expect(titles(await popular())).toEqual(['Top', 'Second', 'Sad'])
  })

  it('applies the List\'s own filter and count', async () => {
    expect(titles(await popular({ scope: 'section', id: other.id }))).toEqual(['Second'])
    expect(titles(await popular({ count: 1 }))).toEqual(['Top'])
  })

  it('never shows a story an editor left out', async () => {
    expect(titles(await popular({}, 3, [s.Sad!.id, s.Top!.id]))).toEqual(['Second'])
  })

  it('over the last day counts only yesterday\'s readers and stories published since the window began, and shows nothing when nothing qualifies (never the newest instead)', async () => {
    // Top was read yesterday but published the day before, so over the last day nothing qualifies.
    expect(await popular({}, 1)).toEqual([])
    await make('posts', { title: `Fresh ${run}`, content: body, section: await ensureTestSection(payload), source: 'wuwf', publishedAt: '2099-06-03T13:00:00.000Z', _status: 'published' }).then((d) => (s.Fresh = d))
    await replaceDay(payload, { day: D3, environment: ENV, source: 'posthog', site: [total(1000)], content: [content(s.Top!.id, 100, 80), content(s.Quiet!.id, 20, 20), content(s.Sad!.id, 10, 5), content(s.Fresh!.id, 40, 30)] })
    expect(titles(await popular({}, 1))).toEqual(['Fresh'])
    expect(titles(await popular())).toEqual(['Top', 'Second', 'Sad', 'Fresh'])
  })

  it('ends the window the day before yesterday until the nightly run has written yesterday', async () => {
    await (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<unknown> } }).drizzle.execute(
      sql`DELETE FROM analytics_site_days WHERE environment = ${ENV} AND day = ${D3}::date`,
    )
    // Now the window is May 31 to June 2: Old (published June 1, inside it now; 800 × 0.7), Second (120 × 0.7) and Sad (70, the last day's weight)
    // rank; Top, read only on the 3rd, does not.
    expect(titles(await popular())).toEqual(['Old', 'Second', 'Sad'])
  })
})
