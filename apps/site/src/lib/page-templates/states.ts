import type { TemplateSetId } from '@/lib/page-sets/registry'

import { recordAddress } from './preview'

/**
 * Which page draws a record (2026-12-09, after the owner found Unearthing Florida offered a second page it could never use). One record has one page, and the admin says which,
 * on the template, on the record and in the record's list. In the order the route tries them (`app/(frontend)/[...path]`):
 *  - `home`: a show whose home page is a page in another set (a hub: Unearthing Florida's page in Unearthing Florida pages; `pages.isShowHome`);
 *  - `coded`: a show with its own design (`productions.theme`), whose pages are built in code;
 *  - `own`: a published page of its own in its kind's set; `own-draft` when that page is only a draft, so the record still has the template;
 *  - `template`: the set's template;
 *  - `none`: no page at its address at all: a record with no address yet (`no-address`), or a syndicated program, whose page is coded (`syndicated`).
 * Pure: the loader (`states-load.ts`) reads the rows.
 */

export type RecordPageState = 'home' | 'coded' | 'own' | 'own-draft' | 'template' | 'no-address' | 'syndicated'

export interface StateRecord {
  id: number | string
  name: string
  slug?: string | null
  path?: string | null
  /** A show's: `original` or `syndicated`. */
  kind?: string | null
  /** A show's own design, if it has one. */
  theme?: string | null
}

export interface StatePage {
  id: number | string
  title: string
  record: number | string | null
  /** Published (a published page with a newer draft is still live). */
  live: boolean
  /** The set the page is in, by name, for a home page in another set. */
  setName?: string
}

export interface RecordPageRow {
  id: number | string
  name: string
  address: string | null
  state: RecordPageState
  /** The page that draws it, or its draft (`own`, `own-draft`, `home`). */
  page: StatePage | null
}

/** Whether a record in this state is drawn with the template (a draft of its own page changes nothing until it is published). */
export const drawsTemplate = (state: RecordPageState): boolean => state === 'template' || state === 'own-draft'

/** Whether a record in this state may be given its own page: it draws the template and has no page yet. */
export const mayGetOwnPage = (state: RecordPageState): boolean => state === 'template'

/** Whether a record in this state has a page of its own that readers see: its own page, or a show's home page elsewhere. */
export const hasLivePage = (state: RecordPageState): boolean => state === 'own' || state === 'home'

const key = (v: number | string | null | undefined) => (v === null || v === undefined ? '' : String(v))

/** Each record and the page that draws it. `ownPages` are the set's pages that name a record; `homePages` the published show home pages in other sets (shows only). */
export function recordPageStates(set: TemplateSetId, records: readonly StateRecord[], ownPages: readonly StatePage[], homePages: readonly StatePage[] = []): RecordPageRow[] {
  const own = new Map<string, StatePage>()
  // One page per record is held on publish; if two exist (a draft and a live one), the live one wins.
  for (const p of ownPages) {
    const k = key(p.record)
    const had = own.get(k)
    if (!had || (p.live && !had.live)) own.set(k, p)
  }
  const home = new Map(homePages.filter((p) => p.live).map((p) => [key(p.record), p] as const))
  return records.map((r) => {
    const address = recordAddress(set, r)
    const mine = own.get(key(r.id)) ?? null
    const row = (state: RecordPageState, page: StatePage | null = null): RecordPageRow => ({ id: r.id, name: r.name, address, state, page })
    if (set === 'show' && r.kind === 'syndicated') return row('syndicated')
    if (!address) return row('no-address', mine)
    const homePage = set === 'show' ? home.get(key(r.id)) : undefined
    if (homePage) return row('home', homePage)
    if (set === 'show' && r.theme) return row('coded')
    if (mine) return row(mine.live ? 'own' : 'own-draft', mine)
    return row('template')
  })
}

/** The counts the template shows ("Used by"): records drawn with it, records with a live page of their own, and drafts of own pages waiting. */
export function templateCounts(rows: readonly RecordPageRow[]): { drawn: number; own: number; drafts: number } {
  return {
    drawn: rows.filter((r) => drawsTemplate(r.state)).length,
    own: rows.filter((r) => hasLivePage(r.state)).length,
    drafts: rows.filter((r) => r.state === 'own-draft').length,
  }
}
