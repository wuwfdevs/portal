import { fellowshipPageOf } from '@/lib/fellowship/route'
import { listHref } from '@/lib/lists/route'
import type { TemplateSetId } from '@/lib/page-sets/registry'
import { draftPreviewPath } from '@/lib/paths'

/**
 * A template's preview (owner, 2026-12-09). A page in a template set has no address of its own, so the admin's preview draws it at a record's address:
 * `/_draft/pages/<page id>/<the record's address>` renders that page, draft and all, around that record (`app/(frontend)/[...path]`). A record's own page previews
 * with its record; the template previews with the record chosen in "Preview with" (`pages.previewSection` and so on, read by nothing else), else a default the server
 * picks (`preview-target.ts`). Pure: no Payload, no React.
 */

/** The page field that chooses the record a template is previewed with, per set. */
export const PREVIEW_FIELD: Readonly<Record<TemplateSetId, 'previewSection' | 'previewTopic' | 'previewPerson' | 'previewShow' | 'previewFellowship'>> = {
  section: 'previewSection',
  topic: 'previewTopic',
  person: 'previewPerson',
  show: 'previewShow',
  fellowship: 'previewFellowship',
}

/** The collection a set's records are in. */
export const RECORD_COLLECTION: Readonly<Record<TemplateSetId, 'sections' | 'categories' | 'contributors' | 'productions' | 'fellowships'>> = {
  section: 'sections',
  topic: 'categories',
  person: 'contributors',
  show: 'productions',
  fellowship: 'fellowships',
}

/** What a record needs for its address: a slug (sections, topics, people, fellowships) or a path (shows). */
export type PreviewRecord = { slug?: string | null; path?: string | null }

/** A record's public address, the one its page is drawn at, or null when it has none yet. */
export function recordAddress(kind: TemplateSetId, record: PreviewRecord): string | null {
  if (kind === 'show') return typeof record.path === 'string' && record.path.startsWith('/') && record.path.length > 1 ? record.path : null
  const slug = typeof record.slug === 'string' && record.slug.length > 0 ? record.slug : null
  if (!slug) return null
  return kind === 'fellowship' ? `/fellowships/${slug}` : listHref(kind, slug, 1)
}

/** The preview address of a page in a template set, drawn around the record at `address`. */
export const templatePreviewPath = (pageId: string | number, address: string): string => `${draftPreviewPath('pages', pageId)}${address}`

/** A fellowship's address as path segments (`fellowships/<slug>`, or `fellowships/<slug>/page/<n>`), the one record address the catch-all does not own: its slug and page, or null. */
export function fellowshipAddressOf(segments: readonly string[]): { slug: string; page: number } | null {
  const [first, slug, word, n] = segments
  if (first !== 'fellowships' || !slug) return null
  if (segments.length === 2) return { slug, page: 1 }
  const page = segments.length === 4 && word === 'page' ? fellowshipPageOf(n) : null
  return page ? { slug, page } : null
}

/** The preview link's parameter that names the record a template is previewed with (the template notice's "Previewing on <name>"). */
export const PREVIEW_ON_PARAM = 'on'

/**
 * A preview link (`/next/preview?path=…&previewSecret=…`, relative or absolute) moved to another target, named `on`: what the admin's "Previewing on" picker does to the open
 * preview at once, before the save that makes the server agree. Encoded as `utilities/generatePreviewPath.ts` encodes it. Null for a link that is not a preview link.
 */
export function retargetPreviewURL(link: string, target: string, on: string, origin = 'http://admin.invalid'): string | null {
  let url: URL
  try {
    url = new URL(link, origin)
  } catch {
    return null
  }
  if (!url.searchParams.has('path')) return null
  url.searchParams.set('path', target === '/' ? '/' : target.split('/').map(encodeURIComponent).join('/'))
  url.searchParams.set(PREVIEW_ON_PARAM, on)
  return /^https?:\/\//.test(link) ? url.toString() : `${url.pathname}${url.search}`
}
