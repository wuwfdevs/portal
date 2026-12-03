import type { Payload } from 'payload'

import { runHogQL, type FetchLike, type PostHogReadConfig } from '@/lib/audience-report/posthog-api'
import { lexicalWordCount } from '@/lib/reading'

import { isDay } from './days'
import { rollupQueries, type RollupEnvironment, type RollupQueryName } from './queries'
import { contentIdOf, contentTypeOf, shapeDay, type ContentMeta, type Rows } from './shape'
import { replaceDay } from './store'

/**
 * Run a day's queries one at a time (PostHog limits how many queries a project may run at once). A failure names its query and PostHog's
 * status ("pageViews: PostHog returned an error (400)."), fixed words only: never the key, the query's text or PostHog's answer.
 */
export async function runRollupQueries(
  posthog: PostHogReadConfig,
  queries: Record<RollupQueryName, string>,
  fetchImpl?: FetchLike,
): Promise<Partial<Record<RollupQueryName, Rows>>> {
  const results: Partial<Record<RollupQueryName, Rows>> = {}
  for (const [name, query] of Object.entries(queries) as [RollupQueryName, string][]) {
    try {
      results[name] = await runHogQL(posthog, query, fetchImpl)
    } catch (e) {
      throw new Error(`${name}: ${e instanceof Error ? e.message : 'failed'}`)
    }
  }
  return results
}

/**
 * Rolls up one station day for one environment: asks PostHog the day's questions (`queries.ts`), reads each story's format and length from
 * Payload, shapes the totals (`shape.ts`) and replaces the day's rows (`store.ts`). Used by the nightly job (`jobs/analyticsRollup.ts`) and the
 * backfill (`scripts/analytics/backfill.ts`). A failed query fails the day: nothing is written, so a day is never half there.
 */

export interface RollupSummary {
  day: string
  environment: RollupEnvironment
  contentRows: number
  siteRows: number
  supportRows: number
  visitRows: number
  pageRows: number
  surge: boolean
  /** Queries that reached the row limit (`ROW_LIMIT`); the day is written, but those totals may be low. */
  truncated: RollupQueryName[]
}

/** Format and words of the posts the day touched (shows and clips have neither). Read as the system: this is a server job, not a reader. */
export async function loadContentMeta(payload: Payload, ids: readonly number[]): Promise<Map<string, ContentMeta>> {
  const meta = new Map<string, ContentMeta>()
  for (let i = 0; i < ids.length; i += 100) {
    const found = await payload.find({
      collection: 'posts',
      depth: 0,
      draft: false,
      limit: 100,
      pagination: false,
      overrideAccess: true,
      select: { format: true, content: true },
      where: { id: { in: ids.slice(i, i + 100) } },
    })
    for (const doc of found.docs) {
      const words = lexicalWordCount((doc as { content?: unknown }).content)
      meta.set(`post:${doc.id}`, { contentType: 'post', contentId: Number(doc.id), format: (doc as { format?: string | null }).format ?? null, words: words > 0 ? words : null })
    }
  }
  return meta
}

/** The post ids the day's results name. */
export function postIdsOf(results: Partial<Record<RollupQueryName, Rows>>): number[] {
  const ids = new Set<number>()
  for (const name of ['attention', 'views', 'contentEvents', 'media', 'paths', 'recirculation'] as const) {
    for (const [kind, id] of results[name] ?? []) {
      const contentId = contentIdOf(id)
      if (contentId !== null && contentTypeOf(kind) === 'post') ids.add(contentId)
    }
  }
  for (const [, id] of results.appeals ?? []) {
    const contentId = contentIdOf(id)
    if (contentId !== null) ids.add(contentId)
  }
  return [...ids].sort((a, b) => a - b)
}

export async function rollupDay(
  payload: Payload,
  { day, environment, posthog, fetchImpl }: { day: string; environment: RollupEnvironment; posthog: PostHogReadConfig; fetchImpl?: FetchLike },
): Promise<RollupSummary> {
  if (!isDay(day)) throw new Error('Not a day')
  const results = await runRollupQueries(posthog, rollupQueries(day, environment), fetchImpl)
  const meta = await loadContentMeta(payload, postIdsOf(results))
  const shaped = shapeDay(results, meta)
  const stored = await replaceDay(payload, { day, environment, source: 'posthog', content: shaped.content, site: shaped.site, support: shaped.support, visits: shaped.visits, pages: shaped.pages })
  return {
    day,
    environment,
    contentRows: shaped.content.length,
    siteRows: shaped.site.length,
    supportRows: shaped.support.length,
    visitRows: shaped.visits.length,
    pageRows: shaped.pages.length,
    surge: stored?.surge ?? false,
    truncated: shaped.truncated,
  }
}

/**
 * The environments the nightly job rolls up, from the deployment's variables. Off unless `ANALYTICS_ROLLUP` is `on`: the production database
 * stays empty until launch (`ROADMAP.md`), so the job must not run there before the tables exist. `production` always when on; staging's
 * events (`preview`) too when `ANALYTICS_ROLLUP_STAGING` is `on`.
 */
export function rollupEnvironments(env: Record<string, string | undefined> = process.env): RollupEnvironment[] {
  if (env.ANALYTICS_ROLLUP?.trim() !== 'on') return []
  return env.ANALYTICS_ROLLUP_STAGING?.trim() === 'on' ? ['production', 'preview'] : ['production']
}
