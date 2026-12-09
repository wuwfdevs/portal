// "Gone": an address that used to be on wuwf.org and will not come back, answered 410 rather than 404.
//
// The rule (owner, 2026-11-04): a bare `/YYYY-MM-DD/slug` was a wire or NPR story Grove carried and WUWF does not keep. Nothing on this
// site owns it, so it answers 410 Gone with a plain page, never a 200 landing page (that would be a soft 404). A *record* at such an
// address (a wire story chosen for publication) wins, so the proxy asks `/api/gone-check` first and only answers 410 when nothing owns the address.
// Pure: no framework, no database.

import { GONE_WEBCASTS } from './gone-webcasts'
import { pathFromSegments } from './paths'

/** A bare wire address: a date, then one segment. Section stories have a section first and never match. */
const BARE_WIRE = /^\/\d{4}-\d{2}-\d{2}\/[^/]+\/?$/

/** Addresses Grove listed that never had a page (a dead entry in its own sitemap). */
const DEAD_ADDRESSES: ReadonlySet<string> = new Set(['/show/14-59'])

/** A story under a section: a section, a date, one segment (`/florida-news/2021-05-04/some-story`). */
const SECTION_STORY = /^\/[a-z0-9][a-z0-9-]*\/\d{4}-\d{2}-\d{2}\/[^/]+\/?$/

/**
 * Whether a section-story address that no record owns answers 410 rather than 404 (owner, 2026-11-04: the partner and NPR stories Grove
 * carried under `news`, `music-arts`, `florida-news` and the local sections are gone). **Off until the Grove import is complete**: until
 * then a WUWF story not yet imported has the same shape, and "gone" would tell search engines to drop it. Turn it on (and nothing else)
 * once the import's post-import check is clean (`scripts/grove/IMPORT.md`, step 6).
 */
export const SECTION_STORIES_GONE = false

/** True when this address may be gone: the proxy checks it against the records before answering 410. */
export function isGoneCandidate(pathname: string, sectionStoriesGone: boolean = SECTION_STORIES_GONE): boolean {
  const bare = pathname.replace(/\/$/, '')
  return BARE_WIRE.test(pathname) || DEAD_ADDRESSES.has(bare) || GONE_WEBCASTS.has(bare) || (sectionStoriesGone && SECTION_STORY.test(pathname))
}

/** Which page to answer with: the UWF webcasts have their own words; every other gone address was another organization's story. */
export const goneKind = (pathname: string): 'webcast' | 'wire' => (GONE_WEBCASTS.has(pathname.replace(/\/$/, '')) ? 'webcast' : 'wire')

/**
 * The stored address for a request's pathname, or null when it cannot be one. A request's path is percent-encoded and a record's is not
 * (`/2026-11-06/caf%C3%A9` is the record `/2026-11-06/café`), so it is decoded the way the catch-all route decodes it, with the same shape rules.
 */
export function recordPathOf(pathname: string): string | null {
  return pathFromSegments(pathname.split('/').filter((s) => s !== ''))
}

/** Next's draft-mode cookie. Staff previewing an unpublished record at its own address carry it; the catch-all route checks it properly. */
export const PREVIEW_COOKIE = '__prerender_bypass'

const page = (lead: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>No longer on wuwf.org</title>
<style>body{font:18px/1.5 system-ui,sans-serif;max-width:36rem;margin:0 auto;padding:4rem 1rem;color:#111;background:#fff}a{color:#0b4f9c}@media (prefers-color-scheme:dark){body{color:#eee;background:#111}a{color:#8ab8ff}}</style>
</head>
<body>
<main>
<h1>This page is no longer on wuwf.org</h1>
<p>${lead}</p>
<p><a href="/">WUWF home</a> · <a href="/search">Search</a></p>
</main>
</body>
</html>
`

/** The body of a 410 response: plain, no scripts, no tracking, a way back. */
export const GONE_HTML = page('It was a story from another news organization, and WUWF no longer carries it. Try the original publisher, or look for local reporting here.')

/** The same for a UWF event webcast or Board of Trustees page. */
export const GONE_WEBCAST_HTML = page('It was a page for a University of West Florida event webcast or Board of Trustees meeting that has ended. For current UWF events and meetings, see the university’s own site.')

export const goneHtml = (pathname: string): string => (goneKind(pathname) === 'webcast' ? GONE_WEBCAST_HTML : GONE_HTML)
