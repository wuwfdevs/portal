// The questions the nightly rollup asks PostHog about one station day, as HogQL. Pure.
//
// Every value in a query is a checked day (`isDay`) or one of the fixed lists here, never text from a request. The events and properties are
// the site's own (`lib/analytics/events.ts`) and PostHog's standard ones (`$pageview`, `$session_id`, `$referring_domain`, `$device_type`,
// `$geoip_*`, `utm_*`). Each query returns rows of plain values in the column order `shape.ts` reads. Results are aggregates; nothing here
// is ever stored but the totals `shape.ts` makes of them.

import { STATION_TIME_ZONE, addDays, isDay } from './days'

/** `production` is the public site; `preview` is staging (every event carries it, `lib/analytics/dispatch.ts`). */
export const ROLLUP_ENVIRONMENTS = ['production', 'preview'] as const
export type RollupEnvironment = (typeof ROLLUP_ENVIRONMENTS)[number]

/** The environment whose rows this deployment reads by default: the public site's on a production deployment, staging's on any other. */
export function deploymentEnvironment(env: Record<string, string | undefined> = process.env): RollupEnvironment {
  return env.VERCEL_ENV === 'production' ? 'production' : 'preview'
}

/** The Give page: its page views are "Give page visits". */
export const GIVE_PATH = '/support'

/** The most rows one query may return. A station's day is far below it; `shape.ts` reports a query that reached it, so a cut is never silent. */
export const ROW_LIMIT = 50_000

/** A quality view: a page view of a piece of content in which it earned at least this many attention seconds. */
export const QUALITY_SECONDS = 15

export type RollupQueryName =
  | 'attention'
  | 'views'
  | 'contentEvents'
  | 'media'
  | 'appeals'
  | 'paths'
  | 'sessions'
  | 'frequency'
  | 'choices'
  | 'recirculation'
  | 'visitSource'
  | 'visitDevice'
  | 'visitRegion'
  | 'visitFrequency'
  | 'pageViews'
  | 'pageEvents'
  | 'pagePaths'
  | 'pageVisitSource'
  | 'pageVisitDevice'
  | 'pageVisitRegion'
  | 'pageVisitFrequency'

const check = (day: string, environment: string) => {
  if (!isDay(day) || !(ROLLUP_ENVIRONMENTS as readonly string[]).includes(environment)) throw new Error('Unknown day or environment')
}

/** From the start of `from` to the start of `to`, station time, in one environment. */
export function between(from: string, to: string, environment: RollupEnvironment): string {
  check(from, environment)
  check(to, environment)
  return `timestamp >= toDateTime('${from} 00:00:00', '${STATION_TIME_ZONE}') and timestamp < toDateTime('${to} 00:00:00', '${STATION_TIME_ZONE}') and properties.environment = '${environment}'`
}

const int = (prop: string) => `coalesce(toInt(properties.${prop}), 0)`

/** The queries for one day, by name. */
export function rollupQueries(day: string, environment: RollupEnvironment): Record<RollupQueryName, string> {
  const w = between(day, addDays(day, 1), environment)
  const prior = between(addDays(day, -30), day, environment)
  const L = `limit ${ROW_LIMIT}`
  // Each page view of content as attention saw it (as `views` counts them), with its visit and browser: the per-content visit breakdowns
  // join it to the visit's first page view (`entry`, the same inputs the site-level `sessions` query reads) or to the browser's earlier days.
  const contentViews = `select properties.view_id as view, properties.content_kind as kind, properties.content_id as id,
        any($session_id) as session, any(distinct_id) as who,
        sum(${int('read_seconds')}) as read, sum(${int('listen_seconds')}) as listen, sum(${int('watch_seconds')}) as watch,
        countIf(properties.max_scroll_pct is not null) as on_page
      from events where ${w} and event = 'content_attention' and properties.view_id is not null and properties.content_id is not null
      group by view, kind, id`
  // The same for pages that are not content (`page_attention`): reading only, and every view is on the page itself.
  const pageViews = `select properties.view_id as view, properties.page_kind as kind, properties.page_id as id,
        any($session_id) as session, any(distinct_id) as who,
        sum(${int('read_seconds')}) as read, 0 as listen, 0 as watch, count() as on_page, max(${int('max_scroll_pct')}) as scroll
      from events where ${w} and event = 'page_attention' and properties.view_id is not null and properties.page_id is not null
      group by view, kind, id`
  const entry = `select $session_id as session,
        argMin(properties.$referring_domain, timestamp) as referrer, argMin(properties.utm_medium, timestamp) as medium,
        argMin(properties.utm_source, timestamp) as utm_source, argMin(properties.$device_type, timestamp) as device,
        argMin(properties.$geoip_country_code, timestamp) as country, argMin(properties.$geoip_subdivision_1_code, timestamp) as state,
        argMin(properties.$geoip_city_name, timestamp) as city
      from events where ${w} and event = '$pageview' and $session_id is not null
      group by session`
  // Page views (those on the content's own page), quality views, browsers, then the seconds of every view, on its page or not (a story's
  // audio heard while reading another page is the story's, and the visit it was heard in is the visit's).
  const measures = `countIf(v.on_page > 0), countIf(v.on_page > 0 and v.read + v.listen + v.watch >= ${QUALITY_SECONDS}),
        count(distinct if(v.on_page > 0, v.who, null)), sum(v.read), sum(v.listen), sum(v.watch)`
  const byVisit = (columns: string, views = contentViews) => `select v.kind, v.id, ${columns}, ${measures}
      from (${views}) as v left join (${entry}) as s on v.session = s.session
      group by v.kind, v.id, ${columns} ${L}`
  const byFrequency = (views: string, event: string) => `select v.kind, v.id, f.days, ${measures}
      from (${views}) as v left join (
        select distinct_id as who, count(distinct toDate(toTimeZone(timestamp, '${STATION_TIME_ZONE}'))) as days
        from events where ${prior} and event = '$pageview'
          and distinct_id in (select distinct_id from events where ${w} and event = '${event}')
        group by who
      ) as f on v.who = f.who
      group by v.kind, v.id, f.days ${L}`
  // Visits in which something was seen before a click through to the donation form.
  const pathsOf = (event: string, kind: string, id: string) => `select seen.kind, seen.id, count(distinct seen.session)
      from (
        select $session_id as session, properties.${kind} as kind, properties.${id} as id, timestamp as at
        from events where ${w} and event = '${event}' and $session_id is not null
      ) as seen
      join (
        select $session_id as session, min(timestamp) as at
        from events where ${w} and event = 'conversion_started' and $session_id is not null group by session
      ) as clicks on seen.session = clicks.session
      where seen.at < clicks.at
      group by seen.kind, seen.id ${L}`
  return {
    // Attention seconds per piece of content, all page views together.
    attention: `select properties.content_kind, properties.content_id,
        sum(${int('read_seconds')}), sum(${int('listen_seconds')}), sum(${int('watch_seconds')})
      from events where ${w} and event = 'content_attention' and properties.content_id is not null
      group by 1, 2 ${L}`,
    // Page views of each piece of content as attention saw them (a view's events with a scroll depth are the page's own content): how many,
    // how many were quality views, the sum of their deepest scrolls, and how many browsers.
    views: `select kind, id, count(), countIf(seconds >= ${QUALITY_SECONDS}), sum(scroll), count(distinct who)
      from (
        select properties.view_id as view, properties.content_kind as kind, properties.content_id as id, any(distinct_id) as who,
          sum(${int('read_seconds')} + ${int('listen_seconds')} + ${int('watch_seconds')}) as seconds,
          max(coalesce(toInt(properties.max_scroll_pct), 0)) as scroll,
          countIf(properties.max_scroll_pct is not null) as on_page
        from events where ${w} and event = 'content_attention' and properties.view_id is not null and properties.content_id is not null
        group by view, kind, id
      ) where on_page > 0
      group by kind, id ${L}`,
    // Views, browsers and engaged reads of stories, episodes and show pages (`ContentSeen`).
    contentEvents: `select properties.content_kind, properties.content_id,
        countIf(event = 'content_viewed'), count(distinct if(event = 'content_viewed', distinct_id, null)),
        countIf(event = 'content_engaged' and properties.engagement_kind = 'read')
      from events where ${w} and event in ('content_viewed', 'content_engaged') and properties.content_id is not null
      group by 1, 2 ${L}`,
    // Plays and completions: story audio (by the story it was started from) and clip video.
    media: `select properties.content_kind, properties.content_id,
        countIf(event = 'listen_started'), countIf(event = 'audio_progressed' and toInt(properties.percent) = 100),
        countIf(event = 'video_started'), countIf(event = 'video_progressed' and toInt(properties.percent) = 100)
      from events where ${w} and event in ('listen_started', 'audio_progressed', 'video_started', 'video_progressed') and properties.content_id is not null
      group by 1, 2 ${L}`,
    // Membership appeals seen and clicked, by where, on which story, and on which page when it was a page.
    appeals: `select properties.surface, properties.content_id, properties.page_kind, properties.page_id,
        countIf(event = 'membership_appeal_shown'), countIf(event = 'membership_appeal_clicked')
      from events where ${w} and event in ('membership_appeal_shown', 'membership_appeal_clicked')
      group by 1, 2, 3, 4 ${L}`,
    // Content seen earlier in the same visit as a click through to the donation form: visits per piece of content.
    paths: pathsOf('content_viewed', 'content_kind', 'content_id'),
    // One row per visit: who (the browser's anonymous id, to count browsers and their frequency), how it arrived, the device and GeoIP place of
    // its first page view, and its totals. The site-level breakdowns are made from these in `shape.ts`.
    sessions: `select $session_id, any(distinct_id),
        argMinIf(properties.$referring_domain, timestamp, event = '$pageview'),
        argMinIf(properties.utm_medium, timestamp, event = '$pageview'),
        argMinIf(properties.utm_source, timestamp, event = '$pageview'),
        argMinIf(properties.$device_type, timestamp, event = '$pageview'),
        argMinIf(properties.$geoip_country_code, timestamp, event = '$pageview'),
        argMinIf(properties.$geoip_subdivision_1_code, timestamp, event = '$pageview'),
        argMinIf(properties.$geoip_city_name, timestamp, event = '$pageview'),
        countIf(event = '$pageview'),
        sumIf(${int('read_seconds')}, event in ('content_attention', 'page_attention')),
        sumIf(${int('listen_seconds')}, event = 'content_attention'),
        sumIf(${int('watch_seconds')}, event = 'content_attention'),
        countIf(event = '$pageview' and properties.$pathname = '${GIVE_PATH}'),
        countIf(event = 'membership_appeal_shown'),
        countIf(event = 'membership_appeal_clicked'),
        countIf(event = 'conversion_started')
      from events where ${w} and $session_id is not null
        and event in ('$pageview', 'content_attention', 'page_attention', 'membership_appeal_shown', 'membership_appeal_clicked', 'conversion_started')
      group by 1 ${L}`,
    // For each browser seen on the day, on how many of the 30 days before it was it seen. A browser not listed was not seen: new.
    frequency: `select distinct_id, count(distinct toDate(toTimeZone(timestamp, '${STATION_TIME_ZONE}')))
      from events where ${prior} and event = '$pageview'
        and distinct_id in (select distinct_id from events where ${w} and event = '$pageview')
      group by 1 ${L}`,
    // Clicks through to the donation form by the frequency chosen (monthly, one time). Never the amount.
    // Clicks through to the donation form by the frequency chosen (monthly, one time). Never the amount.
    choices: `select properties.frequency, count()
      from events where ${w} and event = 'conversion_started'
      group by 1 ${L}`,
    // Views of each story, episode and show page (`content_viewed`) that were in a visit, and how many of them were followed by another page
    // view in the same visit: recirculation per piece of content, as the site-level figure counts it.
    recirculation: `select seen.kind, seen.id, count(), countIf(last.at > seen.at)
      from (
        select $session_id as session, properties.content_kind as kind, properties.content_id as id, timestamp as at
        from events where ${w} and event = 'content_viewed' and $session_id is not null and properties.content_id is not null
      ) as seen
      join (
        select $session_id as session, max(timestamp) as at
        from events where ${w} and event = '$pageview' and $session_id is not null group by session
      ) as last on seen.session = last.session
      group by seen.kind, seen.id ${L}`,
    // Each piece of content's views and seconds by how its visit arrived: the referrer and campaign tags `sourceOf` and `referrerHostOf` read.
    visitSource: byVisit('s.referrer, s.medium, s.utm_source'),
    // By the visit's device.
    visitDevice: byVisit('s.device'),
    // By the visit's GeoIP place (`regionOf`).
    visitRegion: byVisit('s.country, s.state, s.city'),
    // By how many of the 30 days before it the viewing browser was seen (`frequencyOf`); a browser not seen before joins as 0, new.
    visitFrequency: byFrequency(contentViews, 'content_attention'),

    // Pages that are not content (`page_viewed`, `page_attention`), kept apart from content so no editorial figure counts them.
    // Attention's page views of each page: how many, how many quality views, the sum of their deepest scrolls, browsers, and reading seconds.
    pageViews: `select kind, id, count(), countIf(read >= ${QUALITY_SECONDS}), sum(scroll), count(distinct who), sum(read)
      from (${pageViews}) group by kind, id ${L}`,
    // Views and browsers of each page (`PageSeen`).
    pageEvents: `select properties.page_kind, properties.page_id, count(), count(distinct distinct_id)
      from events where ${w} and event = 'page_viewed' and properties.page_id is not null
      group by 1, 2 ${L}`,
    // Pages seen earlier in the same visit as a click through to the donation form.
    pagePaths: pathsOf('page_viewed', 'page_kind', 'page_id'),
    // Each page's views and reading by its visits' source, device, place and the browser's frequency, as for content.
    pageVisitSource: byVisit('s.referrer, s.medium, s.utm_source', pageViews),
    pageVisitDevice: byVisit('s.device', pageViews),
    pageVisitRegion: byVisit('s.country, s.state, s.city', pageViews),
    pageVisitFrequency: byFrequency(pageViews, 'page_attention'),
  }
}

/**
 * The browsers that viewed a page in a range, as one count: what the screens show for "uniques" over more than a day, where daily uniques
 * cannot be added. Only within PostHog's retention (`uniquesPlan`).
 */
export function rangeUniquesQuery(from: string, to: string, environment: RollupEnvironment): string {
  return `select count(distinct distinct_id) from events where ${between(from, addDays(to, 1), environment)} and event = '$pageview'`
}
