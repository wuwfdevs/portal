import type { Payload, Where } from 'payload'

import { PAGE_SETS, isPageSetId, type TemplateSetId } from '@/lib/page-sets/registry'

import { RECORD_COLLECTION } from './preview'
import { RECORD_FIELD } from './record'
import { recordPageStates, type RecordPageRow, type StatePage, type StateRecord } from './states'

/**
 * Reads what `recordPageStates` needs for one set (and one record, if `id` is given): the set's records, its template, its pages that name a record (drafts too), and for shows
 * the published home pages in other sets. For the admin (the template's panel and notice, a record's Page box, the records' list and the sidebar's counts); the caller decides
 * who may ask (`collections/Pages/recordPagesEndpoint.ts` needs `content.write`). Reads as the system and returns names, addresses and page ids, never a page's content.
 */

/** The record's name field: a person's is `name`, every other kind's `title`. */
export const NAME_FIELD: Readonly<Record<TemplateSetId, 'title' | 'name'>> = { section: 'title', topic: 'title', person: 'name', show: 'title', fellowship: 'title' }

const idOf = (v: unknown): number | string | null => {
  if (typeof v === 'number' || (typeof v === 'string' && v.length > 0)) return v
  if (v && typeof v === 'object' && 'id' in v) return idOf((v as { id: unknown }).id)
  return null
}

export interface RecordPagesResult {
  /** The set's template, if it has one (a draft-only template too). */
  template: { id: number | string; title: string } | null
  rows: RecordPageRow[]
}

export async function loadRecordPages(payload: Payload, set: TemplateSetId, id?: number | string): Promise<RecordPagesResult> {
  const field = RECORD_FIELD[set]
  const nameField = NAME_FIELD[set]
  const one: Where[] = id !== undefined ? [{ id: { equals: id } }] : []
  const ownWhere: Where = { and: [{ pageSet: { equals: set } }, id !== undefined ? { [field]: { equals: id } } : { [field]: { exists: true } }] }
  const [records, template, latest, published, homes] = await Promise.all([
    payload.find({
      collection: RECORD_COLLECTION[set],
      depth: 0,
      limit: id !== undefined ? 1 : 2000,
      overrideAccess: true,
      pagination: false,
      sort: nameField,
      select: { [nameField]: true, ...(set === 'show' ? { path: true, kind: true, theme: true } : { slug: true }) } as never,
      where: one.length ? { and: one } : undefined,
    }),
    payload.find({ collection: 'pages', depth: 0, draft: true, limit: 1, overrideAccess: true, pagination: false, sort: 'createdAt', select: { title: true }, where: { and: [{ pageSet: { equals: set } }, { [field]: { exists: false } }] } }),
    payload.find({ collection: 'pages', depth: 0, draft: true, limit: 2000, overrideAccess: true, pagination: false, select: { title: true, [field]: true } as never, where: ownWhere }),
    payload.find({ collection: 'pages', depth: 0, draft: false, limit: 2000, overrideAccess: true, pagination: false, select: { title: true, [field]: true } as never, where: { and: [ownWhere, { _status: { equals: 'published' } }] } }),
    set === 'show'
      ? payload.find({
          collection: 'pages',
          depth: 0,
          draft: false,
          limit: 2000,
          overrideAccess: true,
          pagination: false,
          select: { title: true, show: true, pageSet: true },
          where: { and: [{ isShowHome: { equals: true } }, { _status: { equals: 'published' } }, id !== undefined ? { show: { equals: id } } : { show: { exists: true } }] },
        })
      : Promise.resolve({ docs: [] as Array<Record<string, unknown>> }),
  ])
  const live = new Set((published.docs as unknown as Array<{ id: number | string }>).map((d) => String(d.id)))
  const asRecord = (d: Record<string, unknown>): StateRecord => ({
    id: d.id as number | string,
    name: String(d[nameField] ?? '').trim() || `#${String(d.id)}`,
    slug: (d.slug as string | null | undefined) ?? null,
    path: (d.path as string | null | undefined) ?? null,
    kind: (d.kind as string | null | undefined) ?? null,
    theme: (d.theme as string | null | undefined) ?? null,
  })
  const asPage = (d: Record<string, unknown>, recordField: string, isLive: boolean): StatePage => {
    const pageSet = d.pageSet
    return {
      id: d.id as number | string,
      title: String(d.title ?? ''),
      record: idOf(d[recordField]),
      live: isLive,
      ...(isPageSetId(pageSet) ? { setName: PAGE_SETS[pageSet].name } : {}),
    }
  }
  const rows = recordPageStates(
    set,
    (records.docs as unknown as Array<Record<string, unknown>>).map(asRecord),
    (latest.docs as unknown as Array<Record<string, unknown>>).map((d) => asPage(d, field, live.has(String(d.id)))),
    (homes.docs as unknown as Array<Record<string, unknown>>).map((d) => asPage(d, 'show', true)),
  )
  const t = template.docs[0]
  return { template: t ? { id: t.id, title: String(t.title ?? '') } : null, rows }
}
