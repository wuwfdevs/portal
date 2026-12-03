import { describe, expect, it } from 'vitest'

import { chartbeatDays, dayOf, parseChartbeat, parseCsv, pathOf } from './chartbeat'
import { deviceOf, formatOf, frequencyOf, lengthOf, referrerHostOf, regionOf, sourceOf } from './classify'
import { addDays, dayCount, daysBetween, isDay, stationDayOf, stationYesterday } from './days'
import { GIVE_PATH, QUALITY_SECONDS, rangeUniquesQuery, rollupQueries } from './queries'
import { postIdsOf, rollupEnvironments } from './run'
import { contentIdOf, REFERRERS_PER_CONTENT, shapeContent, shapeDay, shapeSite, shapeSupport, shapeVisits, type ContentMeta, type Rows } from './shape'
import { countLabel, flagsAllowed, isSurge, rateAllowed, trailingMean } from './thresholds'
import { uniquesPlan } from './uniques'

describe('station days', () => {
  it('accepts only real dates written YYYY-MM-DD', () => {
    expect(isDay('2026-12-01')).toBe(true)
    expect(isDay('2024-02-29')).toBe(true)
    for (const bad of ['2026-02-30', '2026-13-01', '2026-1-01', '2026-12-01 ', "2026-12-01' or 1=1", '20261201', '', null, 20261201]) expect(isDay(bad)).toBe(false)
  })
  it('counts days in Pensacola, across daylight saving', () => {
    expect(stationDayOf(new Date('2026-12-02T05:30:00Z'))).toBe('2026-12-01')
    expect(stationDayOf(new Date('2026-12-02T06:30:00Z'))).toBe('2026-12-02')
    expect(stationYesterday(new Date('2026-03-08T09:20:00Z'))).toBe('2026-03-07')
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09')
    expect(daysBetween('2026-11-29', '2026-12-02')).toEqual(['2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02'])
    expect(daysBetween('2026-12-02', '2026-12-01')).toEqual([])
    expect(dayCount('2026-01-01', '2026-12-31')).toBe(365)
  })
})

describe('the queries', () => {
  it('use only the checked day and a known environment', () => {
    const q = rollupQueries('2026-12-01', 'production')
    expect(q.attention).toContain("toDateTime('2026-12-01 00:00:00', 'America/Chicago')")
    expect(q.attention).toContain("toDateTime('2026-12-02 00:00:00', 'America/Chicago')")
    expect(q.attention).toContain("properties.environment = 'production'")
    expect(q.views).toContain(`>= ${QUALITY_SECONDS}`)
    expect(q.sessions).toContain(`'${GIVE_PATH}'`)
    // The frequency window is the 30 days before.
    expect(q.frequency).toContain("toDateTime('2026-11-01 00:00:00', 'America/Chicago')")
    expect(() => rollupQueries("2026-12-01' or 1=1 --", 'production')).toThrow()
    expect(() => rollupQueries('2026-12-01', 'staging' as never)).toThrow()
    expect(rangeUniquesQuery('2026-11-01', '2026-11-28', 'preview')).toContain("toDateTime('2026-11-29 00:00:00'")
  })
  it('break each piece of content down by its visit’s first page view and its browser’s earlier days', () => {
    const q = rollupQueries('2026-12-01', 'production')
    for (const name of ['visitSource', 'visitDevice', 'visitRegion', 'visitFrequency'] as const) {
      expect(q[name]).toContain("event = 'content_attention' and properties.view_id is not null")
      expect(q[name]).toContain(`>= ${QUALITY_SECONDS}`)
      expect(q[name]).toMatch(/limit 50000$/)
    }
    // The visit's entry is read as the site-level `sessions` query reads it: the first page view of the day's visit.
    expect(q.visitSource).toContain('argMin(properties.$referring_domain, timestamp) as referrer')
    expect(q.visitSource).toContain('group by v.kind, v.id, s.referrer, s.medium, s.utm_source')
    expect(q.visitRegion).toContain('group by v.kind, v.id, s.country, s.state, s.city')
    expect(q.visitFrequency).toContain("toDateTime('2026-11-01 00:00:00', 'America/Chicago')")
    expect(q.recirculation).toContain("event = 'content_viewed' and $session_id is not null")
  })
  it('never ask for listen_stopped seconds: time comes from attention only', () => {
    for (const q of Object.values(rollupQueries('2026-12-01', 'production'))) expect(q).not.toMatch(/properties\.seconds/)
  })
})

describe('sorting visits', () => {
  it('names the source from campaign tags first, then the referrer', () => {
    expect(sourceOf('www.google.com')).toBe('search')
    expect(sourceOf('news.google.com')).toBe('search')
    expect(sourceOf('l.facebook.com')).toBe('social')
    expect(sourceOf('t.co')).toBe('social')
    expect(sourceOf('$direct')).toBe('direct')
    expect(sourceOf(null)).toBe('direct')
    expect(sourceOf('wuwf.org')).toBe('internal')
    expect(sourceOf('pnj.com')).toBe('links')
    expect(sourceOf(null, 'email')).toBe('email')
    expect(sourceOf('l.facebook.com', 'newsletter')).toBe('email')
    expect(sourceOf('mail.google.com')).toBe('email')
    expect(sourceOf('chatgpt.com')).toBe('ai')
    expect(sourceOf('gemini.google.com')).toBe('ai')
    expect(sourceOf(null, null, 'chatgpt.com')).toBe('ai')
    expect(referrerHostOf('www.PNJ.com')).toBe('pnj.com')
    for (const bad of [null, '$direct', 'wuwf.org', 'x.vercel.app', 'a b.com', 'localhost', `${'a'.repeat(100)}.com`]) expect(referrerHostOf(bad)).toBeNull()
  })
  it('sorts the Pensacola area, Okaloosa, Florida, the US and the world from GeoIP', () => {
    expect(regionOf('US', 'FL', 'Pensacola')).toBe('pensacola')
    expect(regionOf('US', 'FL', 'Gulf Breeze')).toBe('pensacola')
    expect(regionOf('US', 'FL', 'milton')).toBe('pensacola')
    expect(regionOf('US', 'FL', 'Fort Walton Beach')).toBe('okaloosa')
    expect(regionOf('US', 'FL', 'Tallahassee')).toBe('florida')
    expect(regionOf('US', 'AL', 'Mobile')).toBe('us')
    expect(regionOf('CA', null, 'Toronto')).toBe('world')
    expect(regionOf(null, null, null)).toBe('unknown')
  })
  it('sorts devices, frequency, length and format', () => {
    expect(deviceOf('Mobile')).toBe('mobile')
    expect(deviceOf('Console')).toBe('unknown')
    expect([0, 1, 7, 8, 30].map(frequencyOf)).toEqual(['new', 'returning', 'returning', 'loyal', 'loyal'])
    expect([null, 0, 399, 400, 999, 1000, 1999, 2000].map(lengthOf)).toEqual(['none', 'none', 'short', 'medium', 'medium', 'long', 'long', 'very_long'])
    expect(formatOf('post', 'web')).toBe('text')
    expect(formatOf('post', 'audio')).toBe('audio')
    expect(formatOf('clip', null)).toBe('clip')
  })
})

const day: Partial<Record<string, Rows>> = {
  attention: [
    ['story', '881', 300, 0, 0],
    ['episode', '902', 20, 600, 0],
    ['clip', '12', 10, 0, 90],
    ['story', 'not-an-id', 99, 0, 0],
  ],
  views: [
    ['story', '881', 10, 6, 700, 9],
    ['episode', '902', 4, 4, 400, 4],
    ['clip', '12', 3, 2, 300, 3],
  ],
  contentEvents: [
    ['story', '881', 11, 9, 5],
    ['episode', '902', 4, 4, 1],
  ],
  media: [
    ['episode', '902', 3, 1, 0, 0],
    [null, '12', 0, 0, 3, 1],
  ],
  appeals: [
    ['story', '881', 8, 2],
    ['home', null, 20, 1],
  ],
  paths: [['story', '881', 2]],
  sessions: [
    // session, who, referrer, medium, utm source, device, country, state, city, pv, read, listen, watch, give, seen, clicked, form
    ['s1', 'a', 'www.google.com', null, null, 'Mobile', 'US', 'FL', 'Pensacola', 3, 200, 0, 0, 1, 1, 1, 1],
    ['s2', 'a', '$direct', null, null, 'Mobile', 'US', 'FL', 'Pensacola', 1, 50, 0, 0, 0, 0, 0, 0],
    ['s3', 'b', 'l.facebook.com', null, null, 'Desktop', 'US', 'AL', 'Mobile', 2, 80, 600, 90, 1, 1, 0, 1],
    // A background tab's listening with no page view on the day: seconds count, the visit does not.
    ['s4', 'c', null, null, null, null, null, null, null, 0, 0, 120, 0, 0, 0, 0, 0],
  ],
  frequency: [['a', 9]],
  choices: [
    ['monthly', 1],
    [null, 1],
  ],
}
const meta = new Map<string, ContentMeta>([
  ['post:881', { contentType: 'post', contentId: 881, format: 'web', words: 850 }],
  ['post:902', { contentType: 'post', contentId: 902, format: 'audio', words: null }],
])

describe('shaping a day', () => {
  it('makes one row per piece of content, from attention, views, plays, appeals and paths', () => {
    const rows = shapeContent(day)
    expect(rows.map((r) => `${r.contentType}:${r.contentId}`)).toEqual(['clip:12', 'post:881', 'post:902'])
    const story = rows.find((r) => r.contentId === 881)!
    expect(story).toMatchObject({ views: 11, uniques: 9, qualityViews: 6, attentionViews: 10, readSeconds: 300, scrollPctSum: 700, engagedReads: 5, appealsSeen: 8, appealsClicked: 2, supportSessions: 2 })
    expect(rows.find((r) => r.contentId === 902)).toMatchObject({ listenSeconds: 600, audioStarts: 3, audioCompletes: 1 })
    // A clip has no content_viewed: its views and browsers are attention's.
    expect(rows.find((r) => r.contentType === 'clip')).toMatchObject({ views: 3, uniques: 3, watchSeconds: 90, videoStarts: 3, videoCompletes: 1 })
  })
  it('refuses ids that are not whole numbers', () => {
    expect(contentIdOf('881')).toBe(881)
    expect(contentIdOf(881)).toBe(881)
    for (const bad of ['8.5', '-1', 'abc', '', null, '12345678901']) expect(contentIdOf(bad)).toBeNull()
  })
  it('makes the site totals and breakdowns from visits, counting each browser once', () => {
    const content = shapeContent(day)
    const site = shapeSite(day, content, meta)
    const total = site.find((r) => r.dimension === 'total')!
    expect(total).toMatchObject({ views: 6, uniques: 2, sessions: 3, recirculated: 3, readSeconds: 330, listenSeconds: 720, watchSeconds: 90, qualityViews: 12 })
    expect(site.filter((r) => r.dimension === 'source').map((r) => [r.value, r.views])).toEqual([
      ['direct', 1 + 0],
      ['search', 3],
      ['social', 2],
    ])
    expect(site.filter((r) => r.dimension === 'referrer').map((r) => [r.value, r.views])).toEqual([
      ['google.com', 3],
      ['l.facebook.com', 2],
    ])
    expect(site.find((r) => r.dimension === 'region' && r.value === 'pensacola')).toMatchObject({ views: 4, uniques: 1, sessions: 2 })
    expect(site.find((r) => r.dimension === 'frequency' && r.value === 'loyal')).toMatchObject({ views: 4, uniques: 1 })
    expect(site.find((r) => r.dimension === 'frequency' && r.value === 'new')).toMatchObject({ views: 2, uniques: 1 })
    expect(site.find((r) => r.dimension === 'length' && r.value === 'medium')).toMatchObject({ views: 11, readSeconds: 300 })
    expect(site.find((r) => r.dimension === 'format' && r.value === 'audio')).toMatchObject({ listenSeconds: 600 })
  })
  it('keeps the 50 busiest referring sites by name and adds up the rest', () => {
    const sessions: Rows = Array.from({ length: 60 }, (_, i) => [`s${i}`, `w${i}`, `site${i}.com`, null, null, 'Desktop', 'US', 'FL', 'Pensacola', 60 - i, 0, 0, 0, 0, 0, 0, 0])
    const refs = shapeSite({ sessions }, [], new Map()).filter((r) => r.dimension === 'referrer')
    expect(refs).toHaveLength(51)
    expect(refs[0]).toMatchObject({ value: 'site0.com', views: 60 })
    expect(refs[50]).toMatchObject({ value: 'other', views: 10 + 9 + 8 + 7 + 6 + 5 + 4 + 3 + 2 + 1, sessions: 10 })
  })
  it('keeps each story’s recirculation: its views in a visit, and those followed by another page view', () => {
    const rows = shapeContent({ ...day, recirculation: [['story', '881', 10, 4], ['episode', '902', 3, 5], ['story', 'x', 1, 1]] })
    expect(rows.find((r) => r.contentId === 881)).toMatchObject({ sessionViews: 10, recirculated: 4 })
    // Never more recirculated views than views.
    expect(rows.find((r) => r.contentId === 902)).toMatchObject({ sessionViews: 3, recirculated: 3 })
  })
  it('breaks each piece of content down by its visits’ source, referring site, device, region and frequency', () => {
    // kind, id, ...the dimension's columns, then views, quality views, browsers, read, listen, watch
    const visits = shapeVisits({
      visitSource: [
        ['story', '881', 'l.facebook.com', null, null, 6, 4, 5, 200, 0, 0],
        ['story', '881', 'm.facebook.com', null, null, 1, 0, 1, 10, 0, 0],
        ['story', '881', '', null, 'newsletter', 2, 2, 2, 60, 0, 0],
        ['story', '881', '$direct', null, null, 1, 3, 1, 30, 0, 0],
        // Audio heard on another page: seconds, no view.
        ['episode', '902', 'www.google.com', null, null, 0, 0, 0, 0, 120, 0],
        ['story', 'not-an-id', 'www.google.com', null, null, 9, 9, 9, 9, 9, 9],
      ],
      visitDevice: [['story', '881', 'Mobile', 10, 9, 8, 300, 0, 0]],
      visitRegion: [['story', '881', 'US', 'FL', 'Milton', 7, 6, 6, 250, 0, 0], ['story', '881', 'CA', null, null, 3, 3, 2, 50, 0, 0]],
      visitFrequency: [['story', '881', 0, 2, 1, 2, 20, 0, 0], ['story', '881', 12, 8, 8, 6, 280, 0, 0]],
    })
    const of = (id: number, dimension: string) => visits.filter((v) => v.contentId === id && v.dimension === dimension).map((v) => [v.value, v.views, v.qualityViews, v.uniques])
    expect(of(881, 'source')).toEqual([
      ['direct', 1, 1, 1],
      ['email', 2, 2, 2],
      ['social', 7, 4, 6],
    ])
    expect(of(881, 'referrer')).toEqual([
      ['l.facebook.com', 6, 4, 5],
      ['m.facebook.com', 1, 0, 1],
    ])
    expect(of(881, 'device')).toEqual([['mobile', 10, 9, 8]])
    expect(of(881, 'region')).toEqual([
      ['pensacola', 7, 6, 6],
      ['world', 3, 3, 2],
    ])
    expect(of(881, 'frequency')).toEqual([
      ['loyal', 8, 8, 6],
      ['new', 2, 1, 2],
    ])
    expect(visits.find((v) => v.contentId === 902 && v.dimension === 'source')).toMatchObject({ value: 'search', views: 0, listenSeconds: 120 })
    expect(visits.some((v) => v.contentType === 'post' && v.contentId === 0)).toBe(false)
  })
  it('keeps each piece of content’s ten busiest referring sites by name and adds up the rest', () => {
    const visitSource: Rows = Array.from({ length: 13 }, (_, i) => ['story', '5', `site${i}.com`, null, null, 13 - i, 0, 1, 0, 0, 0])
    const refs = shapeVisits({ visitSource }).filter((r) => r.dimension === 'referrer')
    expect(refs).toHaveLength(REFERRERS_PER_CONTENT + 1)
    expect(refs.find((r) => r.value === 'other')).toMatchObject({ views: 3 + 2 + 1, uniques: 3 })
    expect(shapeDay({ visitSource }, new Map()).visits).toHaveLength(REFERRERS_PER_CONTENT + 1 + 1)
  })
  it('writes a total row even for a day with no visits', () => {
    expect(shapeSite({}, [], new Map()).filter((r) => r.dimension === 'total')).toHaveLength(1)
  })
  it('makes the support rows: totals, place, format, frequency, choice and arrival', () => {
    const support = shapeSupport(day, meta)
    expect(support.find((r) => r.dimension === 'total')).toMatchObject({ appealsSeen: 2, appealsClicked: 1, giveVisits: 2, formClicks: 2, sessions: 4 })
    expect(support.filter((r) => r.dimension === 'surface').map((r) => [r.value, r.appealsSeen, r.appealsClicked])).toEqual([
      ['home', 20, 1],
      ['story', 8, 2],
    ])
    expect(support.filter((r) => r.dimension === 'format').map((r) => r.value)).toEqual(['none', 'text'])
    expect(support.filter((r) => r.dimension === 'choice').map((r) => [r.value, r.formClicks])).toEqual([
      ['monthly', 1],
      ['unknown', 1],
    ])
    expect(support.filter((r) => r.dimension === 'arrival').map((r) => r.value)).toEqual(['search', 'social'])
  })
  it('reports a query that reached the row limit', () => {
    const many: Rows = Array.from({ length: 50_000 }, (_, i) => ['story', String(i + 1), 1, 0, 0])
    expect(shapeDay({ attention: many }, new Map()).truncated).toEqual(['attention'])
  })
  it('lists the posts a day touched, for their format and length', () => {
    expect(postIdsOf(day)).toEqual([881, 902])
  })
})

describe('the small-number and surge rules', () => {
  it('shows a count under 10 as words', () => {
    expect(countLabel(9)).toBe('fewer than 10')
    expect(countLabel(10)).toBe('10')
    expect(countLabel(12_345)).toBe('12,345')
    expect(flagsAllowed(24)).toBe(false)
    expect(flagsAllowed(25)).toBe(true)
    expect(rateAllowed(499)).toBe(false)
    expect(rateAllowed(500)).toBe(true)
  })
  it('calls a surge at 10 clicks and twice the trailing 28-day mean, with a week of history', () => {
    expect(trailingMean([1, 2, 3])).toEqual({ mean: null, days: 3 })
    const month = Array.from({ length: 40 }, (_, i) => (i < 12 ? 100 : 4))
    expect(trailingMean(month)).toEqual({ mean: 4, days: 28 })
    expect(isSurge({ clicks: 9, trailingMean: 1 })).toBe(false)
    expect(isSurge({ clicks: 10, trailingMean: 5 })).toBe(true)
    expect(isSurge({ clicks: 10, trailingMean: 5.1 })).toBe(false)
    expect(isSurge({ clicks: 50, trailingMean: null })).toBe(false)
  })
})

describe('uniques over a range', () => {
  it('asks PostHog within its retention, and adds days (labelled) beyond it or with Chartbeat days', () => {
    expect(uniquesPlan('2026-12-01', '2026-12-01', '2026-12-02', 365)).toEqual({ kind: 'day' })
    expect(uniquesPlan('2026-11-04', '2026-12-01', '2026-12-02', 365)).toEqual({ kind: 'posthog', from: '2026-11-04', to: '2026-12-01' })
    expect(uniquesPlan('2025-11-01', '2026-12-01', '2026-12-02', 365).kind).toBe('sum')
    expect(uniquesPlan('2026-11-04', '2026-12-01', '2026-12-02', 365, { hasChartbeatDays: true })).toEqual({ kind: 'sum', label: 'Sum of daily uniques' })
  })
})

describe('the rollup switch', () => {
  it('is off until ANALYTICS_ROLLUP is on, and adds staging only with its own flag', () => {
    expect(rollupEnvironments({})).toEqual([])
    expect(rollupEnvironments({ ANALYTICS_ROLLUP: 'on' })).toEqual(['production'])
    expect(rollupEnvironments({ ANALYTICS_ROLLUP: 'on', ANALYTICS_ROLLUP_STAGING: 'on' })).toEqual(['production', 'preview'])
    expect(rollupEnvironments({ ANALYTICS_ROLLUP_STAGING: 'on' })).toEqual([])
  })
})

describe('the Chartbeat import', () => {
  it('reads quoted CSV', () => {
    expect(parseCsv('a,b\r\n"x, ""y""",2\n')).toEqual([
      ['a', 'b'],
      ['x, "y"', '2'],
    ])
  })
  it('reads dates and wuwf.org paths, and nothing else', () => {
    expect(dayOf('2025-03-04')).toBe('2025-03-04')
    expect(dayOf('3/4/2025')).toBe('2025-03-04')
    expect(dayOf('2025-02-30')).toBeNull()
    expect(pathOf('https://www.wuwf.org/local-news/2025-03-04/a-story/?utm_source=x#top')).toBe('/local-news/2025-03-04/a-story')
    expect(pathOf('wuwf.org/shows/radiolive')).toBe('/shows/radiolive')
    expect(pathOf('/Local-News/A%20B/')).toBe('/local-news/a b')
    expect(pathOf('https://example.com/a')).toBeNull()
  })
  it('turns an export into reading-only daily rows, the unmatched pages in the total only', () => {
    const csv = [
      'Date,Path,Page Views,Page Uniques,Page Total Time',
      '2025-03-04,wuwf.org/local-news/2025-03-04/a-story,100,80,3000',
      '2025-03-04,wuwf.org/,500,400,6000',
      '2025-03-05,/local-news/2025-03-04/a-story,10,9,200',
      ',/x,1,1,1',
    ].join('\n')
    const { rows, problems } = parseChartbeat(csv)
    expect(rows).toHaveLength(3)
    expect(problems).toEqual(['1 rows had no readable date or wuwf.org page and were left out.'])
    const days = chartbeatDays(rows, (p) => (p === '/local-news/2025-03-04/a-story' ? { contentType: 'post', contentId: 881 } : null))
    expect(days.map((d) => d.day)).toEqual(['2025-03-04', '2025-03-05'])
    expect(days[0]!.content).toEqual([expect.objectContaining({ contentType: 'post', contentId: 881, views: 100, uniques: 80, readSeconds: 3000, listenSeconds: 0, qualityViews: 0 })])
    expect(days[0]!.site[0]).toMatchObject({ dimension: 'total', views: 600, uniques: 480, readSeconds: 9000 })
    expect(days[0]!.unmatchedViews).toBe(500)
  })
  it('works out total engaged time from an average, and refuses a file without the columns it needs', () => {
    const { rows } = parseChartbeat('tz_date,path,page_views,page_avg_time\n2025-03-04,/a,10,30\n')
    expect(rows[0]).toMatchObject({ engagedSeconds: 300, uniques: 0 })
    expect(parseChartbeat('when,where\n1,2').problems.length).toBeGreaterThan(0)
  })
})
