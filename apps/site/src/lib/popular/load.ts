// The server half of "Most popular": the ranked ids for one content type and window, read from the site's own daily table
// (`analytics_content_days`, never PostHog at request time) for the deployment's environment, and kept an hour under the `popular` tag, which the
// nightly rollup revalidates when it finishes a day. The ranking itself is pure (`rank.ts`). Aggregates only: nothing here is per reader.
//
// Imported only from `lib/section-data/load.ts` (itself imported inside the List's async component), because this file loads the Payload config.

import configPromise from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { deploymentEnvironment, type RollupEnvironment } from '@/lib/analytics-rollup/queries'
import { addDays } from '@/lib/analytics-rollup/days'
import { readPopularRows, storedDays } from '@/lib/analytics-rollup/store'

import { popularWindow, POPULAR_TAG, rankPopular, windowEndOf, type PopularWindow } from './rank'

/** A ranking: the window's last day (`windowEndOf`: yesterday, or the day before until the rollup has run) and the ids, most popular first. */
export interface PopularRanking {
  to: string
  ids: number[]
}

/** How long the ranked ids are kept, in seconds. A finished day refreshes them sooner (the rollup revalidates `POPULAR_TAG`). */
export const POPULAR_REVALIDATE = 60 * 60

/** The most ids a ranking keeps: far more than a List shows, so its section, topic or show filter still finds enough. */
export const POPULAR_MAX_RANKED = 500

const readRanking = async (environment: RollupEnvironment, contentType: 'post' | 'clip', days: PopularWindow, yesterday: string): Promise<PopularRanking> => {
  const payload = await getPayload({ config: configPromise })
  const to = windowEndOf(yesterday, await storedDays(payload, environment, addDays(yesterday, -1), yesterday))
  const { from } = popularWindow(to, days)
  const rows = await readPopularRows(payload, environment, from, to, contentType)
  const ids = rankPopular(rows, { yesterday: to, days })
    .slice(0, POPULAR_MAX_RANKED)
    .map((r) => r.contentId)
  return { to, ids }
}
const cachedRanking = unstable_cache(readRanking, ['popular-ranking'], { revalidate: POPULAR_REVALIDATE, tags: [POPULAR_TAG] })

/**
 * The ids of the posts or clips that rank in the window ending `yesterday` (or the day before, until the rollup has written yesterday), most popular first, for this deployment's environment (production's
 * rows on the public site, staging's on a preview). Empty when the table holds nothing for the window (staging until it is backfilled).
 */
export async function popularRanking(contentType: 'post' | 'clip', days: PopularWindow, yesterday: string): Promise<PopularRanking> {
  return cachedRanking(deploymentEnvironment(), contentType, days, yesterday)
}
