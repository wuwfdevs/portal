import { describe, expect, it } from 'vitest'

import { FLAG_MIN_VIEWS } from '@/lib/analytics-rollup/thresholds'

import { dayWeights, pickPopular, windowEndOf, popularWindow, popularWindowOf, POPULAR_DECAY, rankPopular, windowStart, type PopularDayRow } from './rank'

const Y = '2026-12-06' // the station's yesterday
const row = (day: string, contentId: number, v: Partial<PopularDayRow> = {}): PopularDayRow => ({
  day, contentId, views: 30, qualityViews: 10, readSeconds: 0, listenSeconds: 0, watchSeconds: 0, ...v,
})

describe('Most popular: the window', () => {
  it('is the last 1, 3 or 7 station days, ending yesterday', () => {
    expect(popularWindow(Y, 1)).toEqual({ from: Y, to: Y, days: [Y] })
    expect(popularWindow(Y, 3).days).toEqual(['2026-12-04', '2026-12-05', '2026-12-06'])
    expect(popularWindow('2026-03-02', 7).from).toBe('2026-02-24')
  })
  it('ends yesterday once it is rolled up, the day before until then (midnight to the nightly run), and never earlier', () => {
    expect(windowEndOf(Y, new Set([Y, '2026-12-05']))).toBe(Y)
    expect(windowEndOf(Y, new Set(['2026-12-05']))).toBe('2026-12-05')
    expect(windowEndOf(Y, new Set())).toBe(Y)
    expect(windowEndOf(Y, new Set(['2026-12-01']))).toBe(Y)
  })
  it('reads the stored choice, and falls back to 3 days', () => {
    expect(popularWindowOf('1')).toBe(1)
    expect(popularWindowOf('7')).toBe(7)
    expect(popularWindowOf(3)).toBe(3)
    expect(popularWindowOf('30')).toBe(3)
    expect(popularWindowOf(undefined)).toBe(3)
  })
  it('begins at midnight station time on its first day (Central, in standard and daylight time)', () => {
    expect(windowStart(Y, 3).toISOString()).toBe('2026-12-04T06:00:00.000Z')
    expect(windowStart('2026-07-10', 1).toISOString()).toBe('2026-07-10T05:00:00.000Z')
  })
})

describe('Most popular: the decay', () => {
  it('weighs yesterday 1 and each earlier day a fixed fraction of the day after it', () => {
    const w = dayWeights(Y, 3)
    expect(w.get(Y)).toBe(1)
    expect(w.get('2026-12-05')).toBeCloseTo(POPULAR_DECAY)
    expect(w.get('2026-12-04')).toBeCloseTo(POPULAR_DECAY ** 2)
    expect(w.has('2026-12-03')).toBe(false)
  })
  it('puts a story read yesterday above one that had the same readers earlier in the window', () => {
    const ranked = rankPopular([row('2026-12-04', 1, { qualityViews: 40 }), row(Y, 2, { qualityViews: 40 })], { yesterday: Y, days: 3 })
    expect(ranked.map((r) => r.contentId)).toEqual([2, 1])
  })
  it('lets a story that is fading lose to one rising, even with more readers in all', () => {
    // 100 two days ago, 0 since (weighted 49) against 60 yesterday (weighted 60).
    const ranked = rankPopular([row('2026-12-04', 1, { qualityViews: 100, views: 120 }), row(Y, 2, { qualityViews: 60 })], { yesterday: Y, days: 3 })
    expect(ranked.map((r) => r.contentId)).toEqual([2, 1])
  })
})

describe('Most popular: the order', () => {
  it('ranks by quality views, not page views', () => {
    const ranked = rankPopular([row(Y, 1, { views: 500, qualityViews: 5 }), row(Y, 2, { views: 40, qualityViews: 30 })], { yesterday: Y, days: 1 })
    expect(ranked.map((r) => r.contentId)).toEqual([2, 1])
  })
  it('breaks a tie on attention seconds (reading, listening and watching together), then on the newer id', () => {
    const ranked = rankPopular(
      [row(Y, 1, { readSeconds: 100 }), row(Y, 2, { listenSeconds: 90, watchSeconds: 20 }), row(Y, 3, { readSeconds: 50 }), row(Y, 4, { readSeconds: 50 })],
      { yesterday: Y, days: 1 },
    )
    expect(ranked.map((r) => r.contentId)).toEqual([2, 1, 4, 3])
  })
  it('adds a story\'s days together and ignores days outside the window', () => {
    const ranked = rankPopular([row(Y, 1, { qualityViews: 5, views: 15 }), row('2026-12-05', 1, { qualityViews: 5, views: 15 }), row('2026-11-01', 2, { qualityViews: 999, views: 999 })], { yesterday: Y, days: 3 })
    expect(ranked).toEqual([{ contentId: 1, score: 5 + 5 * POPULAR_DECAY, attention: 0, views: 30 }])
  })
})

describe('Most popular: the floor', () => {
  it(`ranks nothing with fewer than ${FLAG_MIN_VIEWS} views in the window, counted unweighted`, () => {
    const ranked = rankPopular(
      [row(Y, 1, { views: FLAG_MIN_VIEWS - 1, qualityViews: 20 }), row(Y, 2, { views: FLAG_MIN_VIEWS, qualityViews: 1 }), row('2026-12-04', 3, { views: FLAG_MIN_VIEWS })],
      { yesterday: Y, days: 3 },
    )
    expect(ranked.map((r) => r.contentId)).toEqual([3, 2])
  })
  it('ranks nothing when nothing clears it', () => {
    expect(rankPopular([row(Y, 1, { views: 3 })], { yesterday: Y, days: 1 })).toEqual([])
  })
})

describe('Most popular: what is shown', () => {
  const since = windowStart(Y, 3)
  const rec = (id: number, publishedAt: string | null = '2026-12-05T15:00:00.000Z') => ({ id, publishedAt })
  const ranked = [3, 1, 2, 4].map((contentId) => ({ contentId }))

  it('keeps rank order, whatever order the records came in, and stops at the count', () => {
    expect(pickPopular(ranked, [rec(1), rec(2), rec(3), rec(4)], { since, count: 3 }).map((r) => r.id)).toEqual([3, 1, 2])
  })
  it('leaves out a story published before the window began (the minute before midnight, station time), and one with no date', () => {
    const records = [rec(3, '2026-12-04T05:59:00.000Z'), rec(1, '2026-12-04T06:00:00.000Z'), rec(2, null), rec(4)]
    expect(pickPopular(ranked, records, { since, count: 6 }).map((r) => r.id)).toEqual([1, 4])
  })
  it('drops a ranked id that is no longer published (the List\'s read did not return it)', () => {
    expect(pickPopular(ranked, [rec(1), rec(4)], { since, count: 6 }).map((r) => r.id)).toEqual([1, 4])
  })
  it('never shows an editor\'s left-out stories or the page\'s own story', () => {
    expect(pickPopular(ranked, [rec(1), rec(2), rec(3), rec(4)], { since, count: 6, leaveOut: [3, '2'] }).map((r) => r.id)).toEqual([1, 4])
  })
  it('leaves out a short video by its story, never by its own id (a clip and a post can share a number)', () => {
    const clips = [{ id: 3, publishedAt: '2026-12-05T15:00:00.000Z', story: 9 }, { id: 1, publishedAt: '2026-12-05T15:00:00.000Z', story: 3 }]
    expect(pickPopular(ranked, clips, { since, count: 6, leaveOut: [3], storyOf: (c) => c.story }).map((r) => r.id)).toEqual([3])
  })
  it('shows fewer when fewer qualify, and nothing when none do', () => {
    expect(pickPopular(ranked, [rec(4)], { since, count: 6 })).toHaveLength(1)
    expect(pickPopular([], [rec(1)], { since, count: 6 })).toEqual([])
  })
})
