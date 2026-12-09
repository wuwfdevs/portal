'use client'

import { Button, useForm, useFormFields } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import { isTemplateSetId, type TemplateSetId } from '@/lib/page-sets/registry'
import { RECORD_NOUN, TEMPLATE_LABEL } from '@/lib/page-templates/arrangement'
import { RECORD_FIELD } from '@/lib/page-templates/record'
import { mayGetOwnPage, templateCounts, type RecordPageRow } from '@/lib/page-templates/states'

import { makeOwnPage, useAdminRoute, useApi, useRecordPages } from './useRecordPages'

/**
 * The side panel of a page in a template set (board 29f). On the set's template: how many records it draws ("Used by"), a way to give one record a page of its own (a copy of
 * the template, saved as a draft for that record), and who edits what. On a record's own page, who edits what; whose page it is and the way back to the template are at the
 * top of the page (`TemplateNotice`). Which page draws each record is `lib/page-templates/states.ts`, so a show whose home page is in another set (Unearthing Florida) counts as
 * having its own page and is never offered a second one. Reads and writes through the REST API as the signed-in person, so access decides.
 */

const idOf = (v: unknown): number | string | null => {
  if (typeof v === 'number' || (typeof v === 'string' && v.length > 0)) return v
  if (v && typeof v === 'object' && 'id' in v) return idOf((v as { id: unknown }).id)
  return null
}

export function TemplatePanel() {
  const set = useFormFields(([fields]) => fields.pageSet?.value)
  const template = useFormFields(([fields]) => fields.template?.value)
  const record = useFormFields(([fields]) => (isTemplateSetId(set) ? fields[RECORD_FIELD[set]]?.value : undefined))
  if (!isTemplateSetId(set) || template !== 'sections') return null
  return idOf(record) === null ? <ForTemplate set={set} /> : <WhoEdits set={set} />
}

export function WhoEdits({ set }: { set: TemplateSetId }) {
  const noun = RECORD_NOUN[set]
  return (
    <div className="wuwf-template-panel">
      <section aria-labelledby="who-edits">
        <h3 id="who-edits">Who edits</h3>
        <ul>
          <li>Publishers edit the {noun.one} template. A change shows on every {noun.one} that has no page of its own.</li>
          <li>Editors edit a {noun.one}&rsquo;s own page.</li>
        </ul>
      </section>
    </div>
  )
}

function ForTemplate({ set }: { set: TemplateSetId }) {
  const api = useApi()
  const router = useRouter()
  const admin = useAdminRoute()
  const { data, error: readError } = useRecordPages(set)
  // A blocks field's value in the form state is its row count, so the rows are read from the whole form's data when the copy is made.
  const { getData } = useForm()
  const [chosen, setChosen] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const noun = RECORD_NOUN[set]

  const free = (data?.rows ?? []).filter((r) => mayGetOwnPage(r.state))
  const counts = data ? templateCounts(data.rows) : null

  const give = async () => {
    const target = free.find((r) => String(r.id) === chosen)
    if (!target) return
    setBusy(true)
    setError(null)
    try {
      // The template's sections as the form holds them now, so the new page starts as this one looks. Saved as a draft: it changes nothing until it is published.
      const { sections, sectionsBelow } = getData() as { sections?: unknown; sectionsBelow?: unknown }
      const id = await makeOwnPage(api, set, target, sections, sectionsBelow)
      router.push(`${admin}/collections/pages/${id}`)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The page could not be made.')
      setBusy(false)
    }
  }

  return (
    <div className="wuwf-template-panel">
      <section aria-labelledby="used-by">
        <h3 id="used-by">Used by</h3>
        {readError ? (
          <p className="wuwf-template-panel__error">The counts could not be read.</p>
        ) : !counts ? (
          <p>Counting…</p>
        ) : (
          <ul>
            <li>
              <span className="wuwf-template-panel__count">{counts.drawn}</span> {counts.drawn === 1 ? noun.one : noun.many} drawn with this template
            </li>
            <li>
              <span className="wuwf-template-panel__count">{counts.own}</span> with a page of {counts.own === 1 ? 'its' : 'their'} own
              {counts.drafts > 0 ? ` (and ${counts.drafts} in draft)` : ''}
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
        <select disabled={!data || busy || free.length === 0} id="give-own-record" onChange={(e) => setChosen(e.target.value)} value={chosen}>
          <option value="">{free.length === 0 && data ? `Every ${noun.one} has a page` : `Choose a ${noun.one}`}</option>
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

/** How a record's page reads in a list: "draft", or the set a show's home page is in. */
const pageNote = (row: RecordPageRow) =>
  row.state === 'own-draft' ? ' · draft, not yet shown' : row.state === 'home' ? ` · its home page${row.page?.setName ? ` in ${row.page.setName}` : ''}` : ''

/** The template's tab of the records with a page of their own ("Sections with their own page", board 29f), a show's home page in another set included. */
export function OwnPagesList() {
  const set = useFormFields(([fields]) => fields.pageSet?.value)
  const admin = useAdminRoute()
  const { data, error } = useRecordPages(isTemplateSetId(set) ? set : null)
  if (!isTemplateSetId(set)) return null
  const noun = RECORD_NOUN[set]
  if (error) return <p className="wuwf-template-panel__error">The pages could not be read.</p>
  if (!data) return <p>Reading…</p>
  const rows = data.rows.filter((r) => r.page && (r.state === 'own' || r.state === 'own-draft' || r.state === 'home'))
  return (
    <div className="wuwf-template-panel">
      <h3>
        {TEMPLATE_LABEL[set] === 'Person' ? 'People' : `${TEMPLATE_LABEL[set]}s`} with their own page ({rows.length})
      </h3>
      {rows.length === 0 ? (
        <p>None yet: every {noun.one} is drawn with this template. Give one its own page from the side panel.</p>
      ) : (
        <ul>
          {rows.map((r) => (
            <li key={String(r.id)}>
              <a href={`${admin}/collections/pages/${r.page!.id}`}>{r.name}</a>
              {pageNote(r)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
