'use client'

import { Button, useConfig, useDocumentInfo, useForm, useFormFields } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useEffect, useState } from 'react'

import { isTemplateSetId, type TemplateSetId } from '@/lib/page-sets/registry'
import { RECORD_NOUN, TEMPLATE_LABEL } from '@/lib/page-templates/arrangement'
import { RECORD_COLLECTION } from '@/lib/page-templates/preview'
import { RECORD_FIELD } from '@/lib/page-templates/record'

/**
 * The side panel of a page in a template set (board 29f). On the set's template: how many records it draws ("Used by"), a way to give one record a page of its own (a copy of
 * the template, saved as a draft for that record), and who edits what. On a record's own page: whose page it is, and a way back to the template (the page is unpublished and
 * kept as a draft, so nothing is lost; owner, 2026-12-09, in place of the board's delete). Reads and writes through the REST API as the signed-in person, so access decides.
 */

type Option = { id: number | string; name: string }

/** The record's name field: a person's is `name`, every other kind's `title`. */
const NAME_FIELD: Readonly<Record<TemplateSetId, 'title' | 'name'>> = { section: 'title', topic: 'title', person: 'name', show: 'title', fellowship: 'title' }

/** The records a template can draw (a themed show keeps its own pages). */
const RECORD_QUERY: Readonly<Record<TemplateSetId, string>> = {
  section: '',
  topic: '',
  person: '',
  show: '&where[and][0][kind][equals]=original&where[and][1][path][exists]=true&where[and][2][theme][exists]=false',
  fellowship: '',
}

const idOf = (v: unknown): number | string | null => {
  if (typeof v === 'number' || (typeof v === 'string' && v.length > 0)) return v
  if (v && typeof v === 'object' && 'id' in v) return idOf((v as { id: unknown }).id)
  return null
}

function useApi() {
  const { config } = useConfig()
  return `${config.serverURL ?? ''}${config.routes.api}`
}

/** The template's own pages: the set's pages that name a record, published or not, with the name of each record. */
function useOwnPages(set: TemplateSetId | null) {
  const api = useApi()
  const [state, setState] = useState<{ pages: Array<{ id: number | string; title: string; record: number | string | null; live: boolean }>; records: Option[]; error: boolean } | null>(null)
  useEffect(() => {
    if (!set) return
    let live = true
    const field = RECORD_FIELD[set]
    Promise.all([
      fetch(`${api}/pages?depth=0&limit=200&draft=true&sort=title&select[title]=true&select[_status]=true&select[${field}]=true&where[and][0][pageSet][equals]=${set}&where[and][1][${field}][exists]=true`, { credentials: 'include' }),
      fetch(`${api}/${RECORD_COLLECTION[set]}?depth=0&limit=500&sort=${NAME_FIELD[set]}&select[${NAME_FIELD[set]}]=true${RECORD_QUERY[set]}`, { credentials: 'include' }),
    ])
      .then(async ([pagesRes, recordsRes]) => {
        if (!pagesRes.ok || !recordsRes.ok) throw new Error('read')
        const pages = ((await pagesRes.json()).docs as Array<Record<string, unknown>>).map((d) => ({
          id: d.id as number | string,
          title: String(d.title ?? ''),
          record: idOf(d[field]),
          live: d._status === 'published',
        }))
        const records = ((await recordsRes.json()).docs as Array<Record<string, unknown>>).map((d) => ({ id: d.id as number | string, name: String(d[NAME_FIELD[set]] ?? `#${d.id}`) }))
        if (live) setState({ pages, records, error: false })
      })
      .catch(() => {
        if (live) setState({ pages: [], records: [], error: true })
      })
    return () => {
      live = false
    }
  }, [api, set])
  return state
}

export function TemplatePanel() {
  const set = useFormFields(([fields]) => fields.pageSet?.value)
  const template = useFormFields(([fields]) => fields.template?.value)
  const record = useFormFields(([fields]) => (isTemplateSetId(set) ? fields[RECORD_FIELD[set]]?.value : undefined))
  if (!isTemplateSetId(set) || template !== 'sections') return null
  return idOf(record) === null ? <ForTemplate set={set} /> : <ForOwnPage set={set} />
}

function WhoEdits({ set }: { set: TemplateSetId }) {
  const noun = RECORD_NOUN[set]
  return (
    <section aria-labelledby="who-edits">
      <h3 id="who-edits">Who edits</h3>
      <ul>
        <li>Publishers edit the {noun.one} template. A change shows on every {noun.one} that has no page of its own.</li>
        <li>Editors edit a {noun.one}&rsquo;s own page.</li>
      </ul>
    </section>
  )
}

function ForTemplate({ set }: { set: TemplateSetId }) {
  const api = useApi()
  const router = useRouter()
  const { config } = useConfig()
  const own = useOwnPages(set)
  // A blocks field's value in the form state is its row count, so the rows are read from the whole form's data when the copy is made.
  const { getData } = useForm()
  const [chosen, setChosen] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const noun = RECORD_NOUN[set]

  const taken = new Set((own?.pages ?? []).map((p) => String(p.record)))
  const free = (own?.records ?? []).filter((r) => !taken.has(String(r.id)))
  const live = (own?.pages ?? []).filter((p) => p.live).length

  const give = async () => {
    const target = free.find((r) => String(r.id) === chosen)
    if (!target) return
    setBusy(true)
    setError(null)
    try {
      // The template's sections as the form holds them now, so the new page starts as this one looks. Saved as a draft: it changes nothing until it is published.
      const { sections, sectionsBelow } = getData() as { sections?: unknown; sectionsBelow?: unknown }
      const res = await fetch(`${api}/pages?draft=true&depth=0`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: target.name,
          // A name for the record list only: a record's own page has no address of its own. The id keeps two records of one name apart.
          slug: `${target.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || set}-${set}-${String(target.id)}`,
          template: 'sections',
          pageSet: set,
          [RECORD_FIELD[set]]: target.id,
          sections: Array.isArray(sections) ? sections : [],
          ...(Array.isArray(sectionsBelow) ? { sectionsBelow } : {}),
          _status: 'draft',
        }),
      })
      const body = await res.json().catch(() => null)
      const id = body?.doc?.id
      if (!res.ok || id === undefined) throw new Error(body?.errors?.[0]?.message ?? 'The page could not be made.')
      router.push(`${config.routes.admin}/collections/pages/${id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The page could not be made.')
      setBusy(false)
    }
  }

  return (
    <div className="wuwf-template-panel">
      <section aria-labelledby="used-by">
        <h3 id="used-by">Used by</h3>
        {!own ? (
          <p>Counting…</p>
        ) : own.error ? (
          <p className="wuwf-template-panel__error">The counts could not be read.</p>
        ) : (
          <ul>
            <li>
              <span className="wuwf-template-panel__count">{Math.max(0, own.records.length - live)}</span> {own.records.length - live === 1 ? noun.one : noun.many} drawn with this template
            </li>
            <li>
              <span className="wuwf-template-panel__count">{live}</span> with a page of {live === 1 ? 'its' : 'their'} own
              {own.pages.length > live ? ` (and ${own.pages.length - live} in draft)` : ''}
            </li>
          </ul>
        )}
      </section>

      <section aria-labelledby="give-own">
        <h3 id="give-own">Give a {noun.one} its own page</h3>
        <p>A copy of this template for one {noun.one}, saved as a draft. Publish it when it is ready; until then the {noun.one} keeps this template.</p>
        <label className="wuwf-sr-only" htmlFor="give-own-record">
          {TEMPLATE_LABEL[set]}
        </label>
        <select disabled={!own || busy || free.length === 0} id="give-own-record" onChange={(e) => setChosen(e.target.value)} value={chosen}>
          <option value="">{free.length === 0 && own ? `Every ${noun.one} has a page` : `Choose a ${noun.one}`}</option>
          {free.map((r) => (
            <option key={String(r.id)} value={String(r.id)}>
              {r.name}
            </option>
          ))}
        </select>
        <Button buttonStyle="secondary" disabled={!chosen || busy} margin={false} onClick={() => void give()} size="small">
          {busy ? 'Making the page…' : 'Make its page'}
        </Button>
        {error && (
          <p className="wuwf-template-panel__error" role="alert">
            {error}
          </p>
        )}
      </section>

      <WhoEdits set={set} />
    </div>
  )
}

function ForOwnPage({ set }: { set: TemplateSetId }) {
  const api = useApi()
  const router = useRouter()
  const { id } = useDocumentInfo()
  const status = useFormFields(([fields]) => fields._status?.value)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const noun = RECORD_NOUN[set]

  const back = async () => {
    if (id === undefined || id === null) return
    if (!window.confirm(`Unpublish this page? The ${noun.one} goes back to the template at once. The page is kept as a draft.`)) return
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`${api}/pages/${id}?depth=0`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ _status: 'draft' }),
      })
      if (!res.ok) throw new Error((await res.json().catch(() => null))?.errors?.[0]?.message ?? 'The page could not be unpublished.')
      router.refresh()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The page could not be unpublished.')
    }
    setBusy(false)
  }

  return (
    <div className="wuwf-template-panel">
      <section aria-labelledby="own-page">
        <h3 id="own-page">This {noun.one}&rsquo;s own page</h3>
        <p>
          {status === 'published'
            ? `Drawn at the ${noun.one}'s address in place of the template.`
            : `A draft: the ${noun.one} keeps the template until this is published.`}
        </p>
        {status === 'published' && (
          <>
            <Button buttonStyle="secondary" disabled={busy} margin={false} onClick={() => void back()} size="small">
              {busy ? 'Unpublishing…' : 'Go back to the template'}
            </Button>
            {error && (
              <p className="wuwf-template-panel__error" role="alert">
                {error}
              </p>
            )}
          </>
        )}
      </section>
      <WhoEdits set={set} />
    </div>
  )
}

/** The template's tab of its records' own pages ("Sections with their own page", board 29f). */
export function OwnPagesList() {
  const set = useFormFields(([fields]) => fields.pageSet?.value)
  const { config } = useConfig()
  const own = useOwnPages(isTemplateSetId(set) ? set : null)
  if (!isTemplateSetId(set)) return null
  const noun = RECORD_NOUN[set]
  if (!own) return <p>Reading…</p>
  if (own.error) return <p className="wuwf-template-panel__error">The pages could not be read.</p>
  const names = new Map(own.records.map((r) => [String(r.id), r.name]))
  return (
    <div className="wuwf-template-panel">
      <h3>
        {TEMPLATE_LABEL[set] === 'Person' ? 'People' : `${TEMPLATE_LABEL[set]}s`} with their own page ({own.pages.length})
      </h3>
      {own.pages.length === 0 ? (
        <p>None yet: every {noun.one} is drawn with this template. Give one its own page from the side panel.</p>
      ) : (
        <ul>
          {own.pages.map((p) => (
            <li key={String(p.id)}>
              <a href={`${config.routes.admin}/collections/pages/${p.id}`}>{names.get(String(p.record)) ?? p.title}</a>
              {p.live ? '' : ' · draft'}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
