// Which page a page that is not content is, for `PageSeen` (`events.ts`, "Pages"). Pure.

import { LIST_PAGES, type ListPage, type PageKind, type PageRef } from './events'

/** A record's page: its kind and its id, or null when the id is not a record id (nothing is measured rather than a wrong page). */
export function pageRefOf(kind: Exclude<PageKind, 'list'>, id: unknown): PageRef | null {
  const s = typeof id === 'number' ? String(id) : typeof id === 'string' ? id : ''
  return /^[1-9]\d{0,9}$/.test(s) ? { page_kind: kind, page_id: s } : null
}

/** A list page with no record, by its fixed name. */
export const listPageRef = (name: ListPage): PageRef => ({ page_kind: 'list', page_id: name })

export const isListPage = (v: unknown): v is ListPage => (LIST_PAGES as readonly unknown[]).includes(v)
