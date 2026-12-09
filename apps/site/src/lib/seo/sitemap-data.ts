// The database reads behind the sitemaps. Which files exist and what they are called is in `sitemap-plan.ts` (pure).
//
// Every read is cached. Story files are refreshed by the `posts-sitemap` tag, which the story hooks already revalidate on
// every publish, unpublish, move and delete; the others have no hook of their own and simply expire (SLOW_REVALIDATE).
// Story files are cut by id, oldest first, so a new story lands in the last file and the earlier ones keep their contents.

import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { stationToday } from '@/lib/events/schedule'
import { listHref } from '@/lib/lists/route'
import { pagePath } from '@/lib/paths'
import { sitemapEntry } from '@/lib/seo/meta'
import { CHUNK_SIZE, indexRequests, type SitemapRequest } from '@/lib/seo/sitemap-plan'
import { published, sitemapStories } from '@/lib/seo/sitemap-where'

export type SitemapUrl = { loc: string; lastmod?: string }

/** How long the files that no hook refreshes may be stale. */
const SLOW_REVALIDATE = 600

export const siteUrl = (): string =>
  (process.env.NEXT_PUBLIC_SERVER_URL || process.env.VERCEL_PROJECT_PRODUCTION_URL || 'https://example.com').replace(/\/$/, '')


const countPosts = unstable_cache(
  async (): Promise<number> => {
    const payload = await getPayload({ config })
    return (await payload.count({ collection: 'posts', overrideAccess: false, where: sitemapStories })).totalDocs
  },
  ['sitemap-posts-count'],
  { tags: ['posts-sitemap'] },
)

/** One numbered file of stories (1-based). Empty past the last file. `lastmod` is the story's real modified date, never the day it was imported. */
export const getPostsChunk = unstable_cache(
  async (page: number): Promise<SitemapUrl[]> => {
    const payload = await getPayload({ config })
    const base = siteUrl()
    const results = await payload.find({
      collection: 'posts',
      overrideAccess: false,
      draft: false,
      depth: 0,
      limit: CHUNK_SIZE,
      page,
      sort: 'id',
      where: sitemapStories,
      select: { path: true, updatedAt: true, publishedAt: true, legacy: { groveId: true, legacyPath: true, modifiedAt: true } },
    })
    return results.docs.flatMap((post) => {
      const entry = sitemapEntry(post, base)
      return entry ? [entry] : []
    })
  },
  ['sitemap-posts-chunk'],
  { tags: ['posts-sitemap'] },
)

/** Standard pages, the home page and the fixed addresses. The fixed ones carry no `lastmod`: there is no true date for them. */
export const getPagesEntries = unstable_cache(
  async (): Promise<SitemapUrl[]> => {
    const payload = await getPayload({ config })
    const base = siteUrl()
    const results = await payload.find({
      collection: 'pages',
      overrideAccess: false,
      draft: false,
      depth: 0,
      limit: 5000,
      pagination: false,
      where: published,
      select: { slug: true, path: true, isHome: true, updatedAt: true, publishedAt: true, legacy: { groveId: true, legacyPath: true, modifiedAt: true } },
    })
    // `/latest` is every story (`/posts` only redirects to it, so it is not listed).
    const fixed: SitemapUrl[] = [{ loc: `${base}${pagePath('search')}` }, { loc: `${base}${listHref('latest', 'latest')}` }, { loc: `${base}/people` }]
    const pages = results.docs.flatMap((page) => {
      const entry = sitemapEntry(page.isHome ? { ...page, path: '/' } : page, base)
      return entry ? [entry] : []
    })
    return [...fixed, ...pages]
  },
  ['sitemap-pages'],
  { tags: ['pages-sitemap'], revalidate: SLOW_REVALIDATE },
)

/** The first page of every section, topic and person list. No `lastmod`: a list has no date of its own. */
export const getListEntries = unstable_cache(
  async (): Promise<SitemapUrl[]> => {
    const payload = await getPayload({ config })
    const base = siteUrl()
    const slugs = async (collection: 'sections' | 'categories' | 'contributors'): Promise<string[]> => {
      const found = await payload.find({ collection, overrideAccess: false, depth: 0, limit: 20000, pagination: false, sort: 'slug', select: { slug: true } })
      return found.docs.map((d) => d.slug).filter((s): s is string => typeof s === 'string' && s !== '')
    }
    const [sections, topics, people] = await Promise.all([slugs('sections'), slugs('categories'), slugs('contributors')])
    return [
      ...sections.map((s) => ({ loc: `${base}${listHref('section', s)}` })),
      ...topics.map((s) => ({ loc: `${base}${listHref('topic', s)}` })),
      ...people.map((s) => ({ loc: `${base}${listHref('person', s)}` })),
    ]
  },
  ['sitemap-lists'],
  { revalidate: SLOW_REVALIDATE },
)

/** Show pages (original and syndicated) and the podcast directory. */
export const getShowEntries = unstable_cache(
  async (): Promise<SitemapUrl[]> => {
    const payload = await getPayload({ config })
    const base = siteUrl()
    const found = await payload.find({ collection: 'productions', overrideAccess: false, depth: 0, limit: 5000, pagination: false, sort: 'path', select: { path: true } })
    const shows = found.docs.flatMap((p) => (p.path ? [{ loc: `${base}${p.path}` }] : []))
    return shows.length > 0 ? [{ loc: `${base}/podcasts` }, ...shows] : []
  },
  ['sitemap-shows'],
  { revalidate: SLOW_REVALIDATE },
)

/** The short-video page and each published clip. `lastmod` is the clip's publish date, or none. */
export const getVideoEntries = unstable_cache(
  async (): Promise<SitemapUrl[]> => {
    const payload = await getPayload({ config })
    const base = siteUrl()
    const found = await payload.find({ collection: 'clips', overrideAccess: false, draft: false, depth: 0, limit: 5000, pagination: false, sort: '-publishedAt', where: published, select: { slug: true, publishedAt: true } })
    const clips = found.docs.flatMap((c) => (c.slug ? [{ loc: `${base}/video/${c.slug}`, ...(c.publishedAt ? { lastmod: c.publishedAt } : {}) }] : []))
    return clips.length > 0 ? [{ loc: `${base}/video` }, ...clips] : []
  },
  ['sitemap-video'],
  { tags: ['clips-sitemap'], revalidate: SLOW_REVALIDATE },
)

/** The RadioLive page, each published show and each artist who has played one. `lastmod` is the show\'s start date, never import time. */
export const getRadioLiveEntries = unstable_cache(
  async (): Promise<SitemapUrl[]> => {
    const payload = await getPayload({ config })
    const base = siteUrl()
    const found = await payload.find({ collection: 'performances', overrideAccess: false, draft: false, depth: 1, limit: 5000, pagination: false, sort: '-startsAt', where: published, select: { slug: true, startsAt: true, lineup: true } })
    const shows = found.docs.flatMap((p) => (p.slug ? [{ loc: `${base}/radiolive/${p.slug}`, lastmod: p.startsAt }] : []))
    const artists = new Set<string>()
    for (const p of found.docs) for (const a of p.lineup ?? []) if (typeof a === 'object' && a?.slug) artists.add(a.slug)
    return shows.length > 0 ? [{ loc: `${base}/radiolive` }, ...shows, ...[...artists].sort().map((slug) => ({ loc: `${base}/radiolive/artists/${slug}` }))] : []
  },
  ['sitemap-radiolive'],
  { tags: ['radiolive-sitemap'], revalidate: SLOW_REVALIDATE },
)

/**
 * The community calendar and every published event that has not ended (its last date is today or later, station time). A past
 * event's page stays up, but it is not worth a crawler's visit. `lastmod` is the event's last save. Refreshed by the event hooks (`events-sitemap`).
 */
export const getEventEntries = unstable_cache(
  async (): Promise<SitemapUrl[]> => {
    const payload = await getPayload({ config })
    const base = siteUrl()
    const found = await payload.find({
      collection: 'events',
      overrideAccess: false,
      draft: false,
      depth: 0,
      limit: 5000,
      pagination: false,
      sort: 'firstDate',
      where: { and: [published, { lastDate: { greater_than_equal: stationToday(new Date()) } }, { path: { exists: true } }] },
      select: { path: true, updatedAt: true },
    })
    const events = found.docs.flatMap((e) => (e.path ? [{ loc: `${base}${e.path}`, ...(e.updatedAt ? { lastmod: e.updatedAt } : {}) }] : []))
    return events.length > 0 ? [{ loc: `${base}/community-calendar` }, ...events] : []
  },
  ['sitemap-events'],
  { tags: ['events-sitemap'], revalidate: SLOW_REVALIDATE },
)

/** The files the index lists right now. */
export async function getIndexRequests(): Promise<SitemapRequest[]> {
  const [posts, pages, lists, shows, video, radiolive, events] = await Promise.all([countPosts(), getPagesEntries(), getListEntries(), getShowEntries(), getVideoEntries(), getRadioLiveEntries(), getEventEntries()])
  return indexRequests({ posts, pages: pages.length, lists: lists.length, shows: shows.length, video: video.length, radiolive: radiolive.length, events: events.length })
}
