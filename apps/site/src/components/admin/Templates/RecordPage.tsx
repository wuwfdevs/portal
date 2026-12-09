'use client'

import { Button, useDocumentInfo } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import { isTemplateSetId, type TemplateSetId } from '@/lib/page-sets/registry'
import { RECORD_NOUN, TEMPLATE_LABEL } from '@/lib/page-templates/arrangement'
import type { RecordPageRow, RecordPageState } from '@/lib/page-templates/states'

import { makeOwnPage, readTemplateSections, useAdminRoute, useApi, useRecordPages } from './useRecordPages'

/**
 * Which page draws a record, on the record itself (2026-12-09: a show given a page of its own showed nothing of it in Original productions). `RecordPageBox` is the side box on
 * a section, topic, person, show or fellowship ("Page": the template, its own page, a show's home page in another set, or its own design), with the way to each and "Give it
 * its own page"; `RecordPageCell` is the same in a word or two in the records' list. The states are `lib/page-templates/states.ts`.
 */

/** The list's words for each state. */
const CELL: Readonly<Record<RecordPageState, string>> = {
  template: 'Template',
  'own-draft': 'Template (own page in draft)',
  own: 'Own page',
  home: 'Home page',
  coded: 'Own design',
  'no-address': 'No address',
  syndicated: 'Syndicated',
}

export function RecordPageCell({ set, rowData }: { set?: string; rowData?: { id?: number | string } }) {
  const known = isTemplateSetId(set) ? set : null
  const { data, error } = useRecordPages(known)
  if (!known || rowData?.id === undefined) return null
  if (error) return <span>?</span>
  const row = data?.rows.find((r) => String(r.id) === String(rowData.id))
  return <span className={row?.state === 'own' || row?.state === 'home' ? 'wuwf-record-page-cell wuwf-record-page-cell--own' : 'wuwf-record-page-cell'}>{row ? CELL[row.state] : '…'}</span>
}

export function RecordPageBox({ set }: { set?: string }) {
  const { id } = useDocumentInfo()
  const known = isTemplateSetId(set) ? set : null
  if (!known) return null
  return (
    <div className="wuwf-template-panel wuwf-record-page">
      <h3>Page</h3>
      {id === undefined || id === null ? <p>Save this {RECORD_NOUN[known].one} first to see which page it uses.</p> : <ForRecord id={id} set={known} />}
    </div>
  )
}

function ForRecord({ set, id }: { set: TemplateSetId; id: number | string }) {
  const api = useApi()
  const admin = useAdminRoute()
  const router = useRouter()
  const { data, error } = useRecordPages(set, id)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const label = TEMPLATE_LABEL[set]
  if (error) return <p className="wuwf-template-panel__error">Which page it uses could not be read.</p>
  const row: RecordPageRow | undefined = data?.rows[0]
  if (!data || !row) return <p>Reading…</p>
  const template = data.template
  const pageLink = row.page ? `${admin}/collections/pages/${row.page.id}` : null
  const templateLink = template ? `${admin}/collections/pages/${template.id}` : null

  const give = async () => {
    if (!template) return
    setBusy(true)
    setFailed(null)
    try {
      const { sections, sectionsBelow } = await readTemplateSections(api, template.id)
      const page = await makeOwnPage(api, set, row, sections, sectionsBelow)
      router.push(`${admin}/collections/pages/${page}`)
    } catch (e) {
      setFailed(e instanceof Error ? e.message : 'The page could not be made.')
      setBusy(false)
    }
  }

  switch (row.state) {
    case 'home':
      return (
        <p>
          Its address shows its home page, {pageLink ? <a href={pageLink}>{row.page?.title}</a> : row.page?.title}
          {row.page?.setName ? ` in ${row.page.setName}` : ''}. That is its one page.
        </p>
      )
    case 'coded':
      return <p>It has its own design: its pages are built in code, not from the {label} template.</p>
    case 'syndicated':
      return <p>A syndicated program: its page, with its airtime and a link to its maker, is built in code.</p>
    case 'no-address':
      return <p>It has no address yet, so it has no page. Give it one first.</p>
    case 'own':
      return (
        <>
          <p>It has its own page, shown at its address in place of the {label} template.</p>
          {pageLink && (
            <p>
              <a href={pageLink}>Open its page</a>
            </p>
          )}
        </>
      )
    case 'own-draft':
      return (
        <>
          <p>Its own page is a draft, so readers still see it drawn with the {label} template.</p>
          {pageLink && (
            <p>
              <a href={pageLink}>Open the draft</a>
            </p>
          )}
        </>
      )
    default:
      return (
        <>
          <p>Drawn with the {label} template, like every {RECORD_NOUN[set].one} without a page of its own.</p>
          <p className="wuwf-record-page__actions">
            {templateLink && <a href={templateLink}>Open the template</a>}
            {template && (
              <Button buttonStyle="secondary" disabled={busy} margin={false} onClick={() => void give()} size="small">
                {busy ? 'Making the page…' : 'Give it its own page'}
              </Button>
            )}
          </p>
          {failed && (
            <p className="wuwf-template-panel__error" role="alert">
              {failed}
            </p>
          )}
        </>
      )
  }
}
