import type { Metadata } from 'next'

import configPromise from '@payload-config'
import { draftMode } from 'next/headers'
import { getPayload } from 'payload'
import { cache } from 'react'

import type { Page, Post } from '@/payload-types'

import { StoryView } from '@/components/Article/StoryView'
import { PageView } from '@/components/PageView'
import { EventView } from '@/components/Events/EventView'
import { PayloadRedirects } from '@/components/PayloadRedirects'
import { ShowView } from '@/components/Show/ShowView'
import { ContentSeen } from '@/components/Analytics/ContentSeen'
import { PageSeen } from '@/components/Analytics/PageSeen'
import { listPageRef, pageRefOf } from '@/lib/analytics/pages'
import { showContentRef, storyContentRef } from '@/lib/analytics/engagement'
import { ShowEpisodesView } from '@/components/Show/ShowEpisodesView'
import { ThemedListView } from '@/components/Show/themed/ThemedListView'
import { ThemedShowView } from '@/components/Show/themed/ThemedShowView'
import { ThemedSupportView } from '@/components/Show/themed/ThemedSupportView'
import { HubNav, hubSetLinkingTo } from '@/components/SectionNav/HubNav'
import { StoryListView } from '@/components/StoryList/StoryListView'
import { loadEventByPath, type EventPageData } from '@/lib/events/load'
import { loadStoryListFor, type StoryListData } from '@/lib/lists/load'
import { listHref, parseListRequest } from '@/lib/lists/route'
import { loadBanner } from '@/lib/banner/load'
import { topUnitHeldBack } from '@/lib/placements/exclusions'
import { loadListPlacements } from '@/lib/placements/load'
import { pathFromSegments } from '@/lib/paths'
import { CODED_SHELL_PATHS } from '@/lib/page-sets/shells'
import { parseEpisodesPath } from '@/lib/shows/episodes-route'
import { loadShowByPath, loadShowEpisodes, type ShowData, type ShowEpisodesPage } from '@/lib/shows/load'
import { parseShowSubpage, type ShowSubpage } from '@/lib/shows/subpaths'
import { loadMembersListeningLevel, loadStationLevels, loadThemedShow, type ThemedShowData } from '@/lib/shows/themed-load'
import { showThemeOf } from '@/lib/shows/themes'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { generateMeta, generateStoryMeta } from '@/utilities/generateMeta'
import { getServerSideURL } from '@/utilities/getURL'
import { mergeOpenGraph } from '@/utilities/mergeOpenGraph'
import { imageUrlOf } from '@/lib/seo/meta'
import { loadClips } from '@/lib/video/load'
import { clipsForSection } from '@/lib/video/section'
import { SectionsPageView, type SectionsPageData } from '@/components/Page/SectionsPageView'
import { RecordPageView } from '@/components/Templates/RecordPageView'
import { FellowshipRecordPage } from '@/components/Templates/FellowshipRecordPage'
import type { FellowshipHubData } from '@/lib/fellowship/load'
import { loadFellowshipHub } from '@/lib/fellowship/load'
import { isTemplateSetId } from '@/lib/page-sets/registry'
import { loadRecordPage } from '@/lib/page-templates/load'
import { fellowshipAddressOf } from '@/lib/page-templates/preview'
import { resolveDraftById, resolvePath, resolveShowHome } from '@/utilities/resolvePath'

// One route for every address on the site (ROADMAP → URL scheme): a path resolves to a story or a page. A campaign agreement shows only while its term runs, and a deleted agreement cannot name the pages it
// reached, so these pages also refresh on a schedule.
export const revalidate = 3600

// A page whose address a coded route also owns (`CODED_SHELL_PATHS`) is not built here: a prerendered copy has no request data and would be served in the shell's place.
export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })
  const [posts, pages] = await Promise.all(
    (['posts', 'pages'] as const).map((collection) =>
      payload.find({ collection, draft: false, limit: 1000, overrideAccess: false, pagination: false, select: { path: true } }),
    ),
  )
  return [...(posts?.docs ?? []), ...(pages?.docs ?? [])]
    .filter((doc): doc is typeof doc & { path: string } => typeof doc.path === 'string' && doc.path.length > 1 && !CODED_SHELL_PATHS.has(doc.path))
    .map(({ path }) => ({ path: path.split('/').filter(Boolean) }))
}

type Args = { params: Promise<{ path?: string[] }> }

type Result =
  | { kind: 'post'; doc: Post; url: string }
  | { kind: 'page'; doc: Pick<Page, 'meta'> & Partial<Page>; url: string }
  | { kind: 'list'; data: StoryListData; url: string; template: Page | null }
  | { kind: 'show-home'; doc: Page; url: string }
  | { kind: 'show'; data: ShowData; url: string; template: Page | null }
  | { kind: 'themed-show'; data: ThemedShowData; url: string }
  | { kind: 'themed-subpage'; data: ThemedShowData; subpage: ShowSubpage; url: string }
  | { kind: 'show-episodes'; data: ShowEpisodesPage; url: string }
  | { kind: 'event'; data: EventPageData; url: string }
  | { kind: 'fellowship'; data: FellowshipHubData; url: string; template: Page }
  | { kind: 'miss'; url: string }

/** `joined` is the request's segments joined with "/" (empty for "/"); a string, so React's cache can key on it. */
const resolveRequest = cache(async (joined: string, draft: boolean): Promise<Result> => {
  const segments = joined === '' ? undefined : joined.split('/')

  // "/" is not resolved here: the home page has its own route (app/(frontend)/page.tsx).
  if (!segments) return { kind: 'miss', url: '/' }

  // A draft that was never published has no path yet: its preview address is /_draft/{collection}/{id}, and only
  // works with the preview cookie (the preview route sets it for signed-in staff).
  if (segments[0] === '_draft') {
    const [, collection, id, ...rest] = segments
    if (!draft || (collection !== 'posts' && collection !== 'pages') || !id) return { kind: 'miss', url: `/${joined}` }
    const hit = await resolveDraftById(collection, decodeURIComponent(id))
    if (rest.length === 0) return hit ? ({ kind: hit.kind, doc: hit.doc, url: `/${joined}` } as Result) : { kind: 'miss', url: `/${joined}` }
    // A page in a template set, drawn around the record whose address follows (`lib/page-templates/preview.ts`).
    const page = hit?.kind === 'page' ? (hit.doc as Page) : null
    return page && isTemplateSetId(page.pageSet) ? resolveTemplatePreview(page, rest, `/${joined}`) : { kind: 'miss', url: `/${joined}` }
  }

  const path = pathFromSegments(segments)
  if (!path) return { kind: 'miss', url: `/${joined}` }
  const hit = await resolvePath(path, draft)
  if (hit) return { kind: hit.kind, doc: hit.doc, url: path } as Result

  // A show's address renders its home page when it has one (a page of sections that names the show and is flagged as its home); otherwise the standard show page below.
  const showHome = await resolveShowHome(path, draft)
  if (showHome) return { kind: 'show-home', doc: showHome, url: path }

  // A show (an original production) at its own address.
  const show = await loadShowByPath(path)
  if (show) {
    // A show with its own theme gets its own look and sub-pages (phase 7a, boards 21-24).
    const themed = show.show.kind === 'original' && showThemeOf(show.show.theme) ? await loadThemedShow(path) : null
    if (themed) return { kind: 'themed-show', data: themed, url: path }
    // An original production with no home page of its own is drawn with its own page in the Show pages set, else the set's template, else the coded show page (`lib/page-templates`).
    const template = show.show.kind === 'original' ? await loadRecordPage('show', show.show.id, draft) : null
    return { kind: 'show', data: show, url: path, template }
  }

  // A themed show's Field Notes, Archive or support page, at the show's address plus /field-notes, /archive or /support.
  const sub = parseShowSubpage(path)
  if (sub) {
    // Only the counts are needed for the lists a page does not show (a limit of 0 would mean "all" to Payload).
    const full = { notes: sub.subpage === 'field-notes' ? 100 : 1, archive: sub.subpage === 'archive' ? 200 : 1 }
    const themed = await loadThemedShow(sub.showPath, full)
    if (themed) return { kind: 'themed-subpage', data: themed, subpage: sub.subpage, url: path }
  }

  // Every episode of a show, a page at a time, at the show's address plus /episodes (and /episodes/page/<n>).
  const episodesList = parseEpisodesPath(path)
  if (episodesList) {
    const data = await loadShowEpisodes(episodesList.showPath, episodesList.page)
    if (data) return { kind: 'show-episodes', data, url: path }
  }

  // A community-calendar event at its own address.
  const event = await loadEventByPath(path)
  if (event) return { kind: 'event', data: event, url: path }

  // No story, page, show or event owns it: it may be a list (a section, a topic, a person), at its page number if it has one.
  const list = parseListRequest(segments)
  const data = list ? await loadStoryListFor(list) : null
  if (!data) return { kind: 'miss', url: path }
  // A section, topic or person is drawn with its own page in its set, else the set's template, else the coded list page (`lib/page-templates`). `/latest` has no record.
  const template = data.kind === 'latest' ? null : await loadRecordPage(data.kind, data.targetId, draft)
  return { kind: 'list', data, url: path, template }
})

/**
 * A template's preview: `page` (a page in a template set, draft and all) drawn around the record at the address in `segments`, whichever page that record is drawn with for
 * readers. Only a record of the page's own kind: a section's template is never drawn around a show.
 */
async function resolveTemplatePreview(page: Page, segments: string[], url: string): Promise<Result> {
  const miss: Result = { kind: 'miss', url }
  if (page.pageSet === 'fellowship') {
    const at = fellowshipAddressOf(segments)
    const data = at ? await loadFellowshipHub(at.slug, at.page) : null
    return data ? { kind: 'fellowship', data, url, template: page } : miss
  }
  if (page.pageSet === 'show') {
    const path = pathFromSegments(segments)
    const show = path ? await loadShowByPath(path) : null
    return show && show.show.kind === 'original' ? { kind: 'show', data: show, url: show.show.path ?? url, template: page } : miss
  }
  const list = parseListRequest(segments)
  const data = list ? await loadStoryListFor(list) : null
  return data && data.kind === page.pageSet ? { kind: 'list', data, url: listHref(data.kind, data.slug, data.page), template: page } : miss
}

export default async function CatchAllPage({ params: paramsPromise }: Args) {
  const { isEnabled: draft } = await draftMode()
  const { path: segments } = await paramsPromise
  const result = await resolveRequest((segments ?? []).join('/'), draft)

  // Nothing owns this path: a redirect an editor made for it, or a real 404.
  if (result.kind === 'miss') return <PayloadRedirects url={result.url} />
  // A story, an episode or a show page reports that it was viewed and read (`ContentSeen`); a draft preview does not.
  if (result.kind === 'post')
    return (
      <>
        {!draft && <ContentSeen content={storyContentRef(result.doc)} />}
        <StoryView draft={draft} post={result.doc} url={result.url} />
      </>
    )
  if (result.kind === 'list') {
    const { kind, targetId } = result.data
    // Short videos on a section's first page: the clips whose story is filed in it. A failed read leaves the strip out, never the page.
    const clips = kind === 'section' && result.data.page === 1 ? clipsForSection(await loadClips().catch(() => []), targetId) : []
    const [placements, banner] = await Promise.all([loadListPlacements({ page: 'list', kind, id: targetId }), loadBanner()])
    // A top unit yields to an emergency banner; the rail beside the stories does not.
    const top = topUnitHeldBack(banner, 'other') ? null : placements.top
    // A list the hub's strip links to (the Voyager's Campus, Sports...) is one of the hub's pages, so it keeps the strip; later pages of the list count as the list.
    const base = listHref(kind, result.data.slug, 1)
    const hub = await hubSetLinkingTo(base)
    // A list is a page, not content: every page of it counts as the one list (`PageSeen`).
    const seen = kind === 'latest' ? listPageRef('latest') : pageRefOf(kind, targetId)
    const first = result.data.page === 1
    return (
      <>
        {!draft && <PageSeen page={seen} />}
        {hub && <HubNav setId={hub} url={base} />}
        {result.template && kind !== 'latest' ? (
          // A template's page: the top unit is a section's, on its first page; the rail is one band in the list, on the first page (owner, 2026-12-09).
          <RecordPageView
            draft={draft}
            page={result.template as unknown as SectionsPageData}
            record={{ kind, list: result.data, clips, rail: first ? placements.rail : [] }}
            top={kind === 'section' && first ? top : null}
            url={result.url}
          />
        ) : (
          <StoryListView clips={clips} data={result.data} rail={placements.rail} top={top} />
        )}
      </>
    )
  }
  if (result.kind === 'show-home') {
    const show = result.doc.show
    const showId = typeof show === 'object' && show ? show.id : show
    return (
      <>
        {!draft && showId != null && <ContentSeen content={showContentRef({ id: showId })} />}
        <SectionsPageView draft={draft} page={result.doc as unknown as SectionsPageData} url={result.url} />
      </>
    )
  }
  if (result.kind === 'fellowship') return <FellowshipRecordPage data={result.data} draft={draft} page={result.template} />
  if (result.kind === 'event')
    return (
      <>
        {!draft && <PageSeen page={pageRefOf('event', result.data.event.id)} />}
        <EventView data={result.data} />
      </>
    )
  if (result.kind === 'themed-show')
    return (
      <>
        <ContentSeen content={showContentRef(result.data.show)} />
        <ThemedShowView data={result.data} independenceHref={await independenceHrefOf()} />
      </>
    )
  if (result.kind === 'show-episodes')
    return (
      <>
        {!draft && <PageSeen page={pageRefOf('episodes', result.data.show.id)} />}
        <ShowEpisodesView data={result.data} />
      </>
    )
  if (result.kind === 'themed-subpage') {
    if (result.subpage === 'support') return <ThemedSupportView data={result.data} levels={await loadStationLevels()} membersLevel={await loadMembersListeningLevel()} />
    return <ThemedListView data={result.data} list={result.subpage} />
  }
  if (result.kind === 'show') {
    const settings = await getCachedGlobal('site-settings', 1)()
    const policy = settings?.independencePolicy && typeof settings.independencePolicy === 'object' ? settings.independencePolicy : null
    const independenceHref = policy?.slug ? `/${policy.slug}` : null
    return (
      <>
        {!draft && <ContentSeen content={showContentRef(result.data.show)} />}
        {result.template ? (
          <RecordPageView draft={draft} independenceHref={independenceHref} page={result.template as unknown as SectionsPageData} record={{ kind: 'show', show: result.data }} url={result.url} />
        ) : (
          <ShowView data={result.data} independenceHref={independenceHref} />
        )}
      </>
    )
  }
  // Any other page record (a page of sections, the giving and sponsor pages) is a page, not content.
  const page = result.doc as Page
  return (
    <>
      {!draft && <PageSeen page={pageRefOf(page.isHome ? 'home' : 'page', page.id)} />}
      <PageView draft={draft} page={page} url={result.url} />
    </>
  )
}

export async function generateMetadata({ params: paramsPromise }: Args): Promise<Metadata> {
  const { isEnabled: draft } = await draftMode()
  const { path: segments } = await paramsPromise
  const result = await resolveRequest((segments ?? []).join('/'), draft)
  if (result.kind === 'post') return generateStoryMeta(result.doc)
  if (result.kind === 'show-episodes') {
    const { show, page } = result.data
    const title = `All episodes${page > 1 ? ` (page ${page})` : ''} · ${show.title}`
    return { title, alternates: { canonical: result.url }, openGraph: mergeOpenGraph({ title, url: result.url }) }
  }
  if (result.kind === 'themed-subpage') {
    const { show } = result.data
    const title = result.subpage === 'support' ? `Support ${show.title}` : `${result.subpage === 'archive' ? 'The Archive' : 'Field Notes'} · ${show.title}`
    return { title, alternates: { canonical: result.url }, openGraph: mergeOpenGraph({ title, url: result.url }) }
  }
  if (result.kind === 'show' || result.kind === 'themed-show') {
    const { show, heroImage } = result.data
    const image = imageUrlOf(heroImage, getServerSideURL())
    const description = show.summary ?? undefined
    return {
      title: show.title,
      description,
      alternates: { canonical: result.url },
      openGraph: mergeOpenGraph({ title: show.title, ...(description ? { description } : {}), url: result.url, ...(image ? { images: [{ url: image }] } : {}) }),
    }
  }
  // A show's home page: its own SEO words (else the page's title), at the show's address, which is its one canonical address.
  if (result.kind === 'show-home') return generateMeta({ doc: { ...result.doc, path: result.url } })
  if (result.kind === 'fellowship') return { title: result.data.fellowship.title, robots: { index: false } }
  if (result.kind === 'event') return { title: result.data.event.title, description: result.data.event.teaser ?? undefined, alternates: { canonical: result.url } }
  if (result.kind === 'list') {
    const { kind, slug, title, blurb, page } = result.data
    return {
      title: `${title}${page > 1 ? ` (page ${page})` : ''}`,
      description: blurb ?? undefined,
      // Page 2 and beyond are their own addresses; each is its own canonical, and none is blocked from search.
      alternates: { canonical: listHref(kind, slug, page) },
    }
  }
  return generateMeta({ doc: result.kind === 'miss' ? null : result.doc })
}

async function independenceHrefOf(): Promise<string | null> {
  const settings = await getCachedGlobal('site-settings', 1)()
  const policy = settings?.independencePolicy && typeof settings.independencePolicy === 'object' ? settings.independencePolicy : null
  return policy?.slug ? `/${policy.slug}` : null
}
