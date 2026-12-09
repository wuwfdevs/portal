'use client'

import { useConfig } from '@payloadcms/ui'
import { useEffect, useState } from 'react'

import type { TemplateSetId } from '@/lib/page-sets/registry'
import { RECORD_FIELD } from '@/lib/page-templates/record'
import type { RecordPageRow } from '@/lib/page-templates/states'

/** What `GET /api/pages/record-pages` answers (`collections/Pages/recordPagesEndpoint.ts`). */
export interface RecordPages {
  template: { id: number | string; title: string } | null
  rows: RecordPageRow[]
}

export function useApi() {
  const { config } = useConfig()
  return `${config.serverURL ?? ''}${config.routes.api}`
}

export function useAdminRoute() {
  const { config } = useConfig()
  return config.routes.admin
}

/**
 * Which page draws each record of a set, or one record (`id`). Asked once per set and record while the page is open (several parts of one screen ask the same question), and
 * again after `refresh()`. `null` while it is read; `{ error }` if it could not be.
 */
const inFlight = new Map<string, Promise<RecordPages>>()

export function useRecordPages(set: TemplateSetId | null, id?: number | string | null): { data: RecordPages | null; error: boolean; refresh: () => void } {
  const api = useApi()
  const [state, setState] = useState<{ data: RecordPages | null; error: boolean }>({ data: null, error: false })
  const [tick, setTick] = useState(0)
  const one = id !== undefined
  useEffect(() => {
    if (!set || (one && (id === null || id === ''))) return
    let live = true
    const url = `${api}/pages/record-pages?set=${set}${one ? `&id=${encodeURIComponent(String(id))}` : ''}`
    let request = inFlight.get(url)
    if (!request || tick > 0) {
      request = fetch(url, { credentials: 'include' }).then(async (res) => {
        if (!res.ok) throw new Error('read')
        return (await res.json()) as RecordPages
      })
      inFlight.set(url, request)
      // Forget it once answered, so the next screen asks again.
      request.finally(() => setTimeout(() => inFlight.delete(url), 2000)).catch(() => undefined)
    }
    request
      .then((data) => {
        if (live) setState({ data, error: false })
      })
      .catch(() => {
        if (live) setState({ data: null, error: true })
      })
    return () => {
      live = false
    }
  }, [api, set, id, one, tick])
  return { ...state, refresh: () => setTick((n) => n + 1) }
}

/** A URL-safe name for the record list only: a record's own page has no address of its own. The id keeps two records of one name apart. */
const slugFor = (name: string, set: TemplateSetId, id: number | string) => `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || set}-${set}-${String(id)}`

/**
 * Makes a record's own page: a draft copy of the template's sections for that record (board 29f, "Give a <record> its own page"). Nothing changes for readers until it is
 * published. Returns the new page's id. `sections` are the template's as the caller has them (the template's form, or the template read from the API).
 */
export async function makeOwnPage(api: string, set: TemplateSetId, record: { id: number | string; name: string }, sections: unknown, sectionsBelow: unknown): Promise<number | string> {
  const res = await fetch(`${api}/pages?draft=true&depth=0`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: record.name,
      slug: slugFor(record.name, set, record.id),
      template: 'sections',
      pageSet: set,
      [RECORD_FIELD[set]]: record.id,
      sections: Array.isArray(sections) ? sections : [],
      ...(Array.isArray(sectionsBelow) ? { sectionsBelow } : {}),
      _status: 'draft',
    }),
  })
  const body = await res.json().catch(() => null)
  const id = body?.doc?.id
  if (!res.ok || id === undefined) throw new Error(body?.errors?.[0]?.message ?? 'The page could not be made.')
  return id
}

/** Reads the set's template (its latest draft) for `makeOwnPage` when the caller is not on the template's own screen. */
export async function readTemplateSections(api: string, templateId: number | string): Promise<{ sections: unknown; sectionsBelow: unknown }> {
  const res = await fetch(`${api}/pages/${templateId}?draft=true&depth=0`, { credentials: 'include' })
  if (!res.ok) throw new Error('The template could not be read.')
  const doc = (await res.json()) as { sections?: unknown; sectionsBelow?: unknown }
  return { sections: doc.sections ?? [], sectionsBelow: doc.sectionsBelow ?? [] }
}

/** Unpublishes a record's own page, so the record goes back to the template; the page is kept as a draft. */
export async function unpublishPage(api: string, id: number | string): Promise<void> {
  const res = await fetch(`${api}/pages/${id}?depth=0`, {
    method: 'PATCH',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ _status: 'draft' }),
  })
  if (!res.ok) throw new Error((await res.json().catch(() => null))?.errors?.[0]?.message ?? 'The page could not be unpublished.')
}
