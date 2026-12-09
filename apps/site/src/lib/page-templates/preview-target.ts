import type { Payload, Where } from 'payload'

import { isTemplateSetId, type TemplateSetId } from '@/lib/page-sets/registry'

import { PREVIEW_FIELD, RECORD_COLLECTION, recordAddress, templatePreviewPath, type PreviewRecord } from './preview'
import { RECORD_FIELD } from './record'

/**
 * The preview address of a page in a template set (`preview.ts`), for the admin's preview and live preview. Payload asks again after every save (autosave too), so
 * choosing another record in "Preview with" moves the preview to it. Reads as the system: only staff in the admin reach it, and it returns an address, never a record.
 */

const idOf = (v: unknown): number | string | null => {
  if (typeof v === 'number' || (typeof v === 'string' && v.length > 0)) return v
  if (v && typeof v === 'object' && 'id' in v) return idOf((v as { id: unknown }).id)
  return null
}

/** A record's address and its name (a person's is `name`, every other kind's `title`), for "Preview on <name>". */
const SELECT = { slug: true, path: true, title: true, name: true } as const

type Named = PreviewRecord & { title?: string | null; name?: string | null }

/** The story field that files a story under a list's record. */
const STORY_FIELD = { section: 'section', topic: 'categories', person: 'contributors' } as const

/** A show the template draws: an original production with an address and no theme of its own (a themed show keeps its own pages). */
const SHOW_WHERE: Where = { and: [{ kind: { equals: 'original' } }, { path: { exists: true } }, { theme: { exists: false } }] }

/** The record a template previews with when none is chosen: a list's, the one the newest published story is filed under; otherwise the most recently changed. */
async function defaultRecord(payload: Payload, kind: TemplateSetId): Promise<PreviewRecord | null> {
  if (kind === 'section' || kind === 'topic' || kind === 'person') {
    const field = STORY_FIELD[kind]
    const story = (
      await payload.find({
        collection: 'posts',
        depth: 1,
        draft: false,
        limit: 1,
        overrideAccess: true,
        pagination: false,
        select: { [field]: true },
        populate: { [RECORD_COLLECTION[kind]]: SELECT } as never,
        sort: '-publishedAt',
        where: { and: [{ _status: { equals: 'published' } }, { [field]: { exists: true } }] },
      })
    ).docs[0] as unknown as Record<string, unknown> | undefined
    const filed = story?.[field]
    const first = (Array.isArray(filed) ? filed : [filed]).find((r): r is PreviewRecord => Boolean(r) && typeof r === 'object' && recordAddress(kind, r as PreviewRecord) !== null)
    if (first) return first
  }
  const found = await payload.find({
    collection: RECORD_COLLECTION[kind],
    depth: 0,
    limit: 1,
    overrideAccess: true,
    pagination: false,
    select: SELECT,
    sort: '-updatedAt',
    where: kind === 'show' ? SHOW_WHERE : { slug: { exists: true } },
  })
  return (found.docs[0] as PreviewRecord | undefined) ?? null
}

/**
 * The preview address of a page in a template set and the name of the record it is drawn with, or null when the page is in no such set, is not saved yet, or no record has an
 * address to draw it at.
 */
export async function templatePreviewTarget(payload: Payload, data: Record<string, unknown> | null | undefined): Promise<{ address: string; name: string } | null> {
  const set = data?.pageSet
  const pageId = idOf(data?.id)
  if (!data || pageId === null || !isTemplateSetId(set) || data.template !== 'sections') return null
  const chosen = idOf(data[RECORD_FIELD[set]]) ?? idOf(data[PREVIEW_FIELD[set]])
  const record = chosen !== null ? ((await payload.findByID({ collection: RECORD_COLLECTION[set], depth: 0, id: chosen, overrideAccess: true, select: SELECT }).catch(() => null)) as Named | null) : null
  const target: Named | null = record && recordAddress(set, record) ? record : await defaultRecord(payload, set)
  const address = target ? recordAddress(set, target) : null
  if (!target || !address) return null
  return { address: templatePreviewPath(pageId, address), name: (target.title ?? target.name ?? '').trim() }
}
