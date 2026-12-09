'use client'

import { Button, useDocumentInfo, useField, useFormFields, useLivePreviewContext } from '@payloadcms/ui'
import { useRouter } from 'next/navigation'
import React, { useState } from 'react'

import { isTemplateSetId, type TemplateSetId } from '@/lib/page-sets/registry'
import { RECORD_NOUN, TEMPLATE_LABEL } from '@/lib/page-templates/arrangement'
import { PREVIEW_FIELD, PREVIEW_ON_PARAM, retargetPreviewURL, templatePreviewPath } from '@/lib/page-templates/preview'
import { RECORD_FIELD } from '@/lib/page-templates/record'
import { drawsTemplate, templateCounts, type RecordPageRow } from '@/lib/page-templates/states'

import { unpublishPage, useAdminRoute, useApi, useRecordPages } from './useRecordPages'

/**
 * What a page in a template set is, said at the top of the page (2026-12-09: in the side panel it was missed, and the record field in the sidebar could turn the template into
 * one record's page without a word). On the set's template: that it is the template, how many records it draws, and "Previewing on", the record the preview draws it around
 * (it was "Preview with", low in the sidebar). On a record's own page: whose page it is, whether readers see it, and the way back to the template. Which page draws a record is
 * `lib/page-templates/states.ts`.
 */

const idOf = (v: unknown): number | string | null => {
  if (typeof v === 'number' || (typeof v === 'string' && v.length > 0)) return v
  if (v && typeof v === 'object' && 'id' in v) return idOf((v as { id: unknown }).id)
  return null
}

export function TemplateNotice() {
  const set = useFormFields(([fields]) => fields.pageSet?.value)
  const template = useFormFields(([fields]) => fields.template?.value)
  const record = useFormFields(([fields]) => (isTemplateSetId(set) ? fields[RECORD_FIELD[set]]?.value : undefined))
  if (!isTemplateSetId(set) || template !== 'sections') return null
  const id = idOf(record)
  return id === null ? <OnTemplate set={set} /> : <OnOwnPage id={id} set={set} />
}

function OnTemplate({ set }: { set: TemplateSetId }) {
  const { data } = useRecordPages(set)
  const noun = RECORD_NOUN[set]
  const counts = data ? templateCounts(data.rows) : null
  return (
    <div className="wuwf-template-notice" role="note">
      <p className="wuwf-template-notice__lead">
        <strong>{TEMPLATE_LABEL[set]} template.</strong>{' '}
        {counts
          ? `It draws ${counts.drawn} ${counts.drawn === 1 ? noun.one : noun.many} that ${counts.drawn === 1 ? 'has' : 'have'} no page of ${counts.drawn === 1 ? 'its' : 'their'} own, so a change here shows on all of them.`
          : `It draws every ${noun.one} that has no page of its own, so a change here shows on all of them.`}{' '}
        {counts && counts.own > 0
          ? `${counts.own} ${counts.own === 1 ? `${noun.one} has its` : `${noun.many} have their`} own page${counts.drafts > 0 ? ` and ${counts.drafts} more ${counts.drafts === 1 ? 'is' : 'are'} in draft` : ''} (the Own pages tab). `
          : counts && counts.drafts > 0
            ? `${counts.drafts} own ${counts.drafts === 1 ? 'page is' : 'pages are'} in draft (the Own pages tab). `
            : ''}
        Only a publisher can change it.
      </p>
      <PreviewingOn rows={data?.rows ?? null} set={set} />
    </div>
  )
}

/** "Previewing on": the record the preview draws the template around. It writes the page's hidden "Preview with" field (saved with the page) and moves the open preview at once. */
function PreviewingOn({ set, rows }: { set: TemplateSetId; rows: RecordPageRow[] | null }) {
  const { id: pageId } = useDocumentInfo()
  const { value, setValue } = useField<number | string | null>({ path: PREVIEW_FIELD[set] })
  const { url, setURL, previewURL, setPreviewURL } = useLivePreviewContext()
  const noun = RECORD_NOUN[set]
  // Records the template draws first; one with a page of its own still previews the template around it.
  const options = (rows ?? []).filter((r) => r.address && (drawsTemplate(r.state) || r.state === 'own'))
  const current = idOf(value)
  // With nothing chosen, the server picks the record (`preview-target.ts`) and names it on the preview link.
  const defaultName = previewURL ? new URL(previewURL, 'http://admin.invalid').searchParams.get(PREVIEW_ON_PARAM) : null
  const choose = (raw: string) => {
    const row = options.find((r) => String(r.id) === raw) ?? null
    setValue(row ? row.id : null)
    if (!row?.address || pageId === undefined || pageId === null) return
    const target = templatePreviewPath(pageId, row.address)
    const origin = typeof window === 'undefined' ? undefined : window.location.origin
    const live = url ? retargetPreviewURL(url, target, row.name, origin) : null
    if (live) setURL(live)
    const button = previewURL ? retargetPreviewURL(previewURL, target, row.name, origin) : null
    if (button) setPreviewURL(button)
  }
  if (pageId === undefined || pageId === null) return <p className="wuwf-template-notice__preview">Save the template once to preview it on a {noun.one}.</p>
  return (
    <p className="wuwf-template-notice__preview">
      <label htmlFor="template-previewing-on">Previewing on</label>
      <select disabled={!rows} id="template-previewing-on" onChange={(e) => choose(e.target.value)} value={current === null ? '' : String(current)}>
        <option value="">
          {set === 'show' || set === 'fellowship' ? `The ${noun.one} changed most recently` : `The ${noun.one} of the newest story`}
          {current === null && defaultName ? ` (${defaultName})` : ''}
        </option>
        {options.map((r) => (
          <option key={String(r.id)} value={String(r.id)}>
            {r.name}
            {r.state === 'own' ? ' (has its own page)' : ''}
          </option>
        ))}
      </select>
      <span className="wuwf-template-notice__hint">Only the preview uses this: readers see each {noun.one} with its own.</span>
    </p>
  )
}

function OnOwnPage({ set, id }: { set: TemplateSetId; id: number | string }) {
  const api = useApi()
  const admin = useAdminRoute()
  const router = useRouter()
  const { id: pageId } = useDocumentInfo()
  const status = useFormFields(([fields]) => fields._status?.value)
  const { data, error } = useRecordPages(set, id)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState<string | null>(null)
  const row = data?.rows[0] ?? null
  const noun = RECORD_NOUN[set]
  const label = TEMPLATE_LABEL[set]
  const name = row?.name ?? `This ${noun.one}`
  const elsewhere = row?.page && String(row.page.id) !== String(pageId) ? row.page : null

  const back = async () => {
    if (pageId === undefined || pageId === null) return
    if (!window.confirm(`Unpublish this page? ${name} goes back to the ${label} template at once. The page is kept as a draft.`)) return
    setBusy(true)
    setFailed(null)
    try {
      await unpublishPage(api, pageId)
      router.refresh()
    } catch (e) {
      setFailed(e instanceof Error ? e.message : 'The page could not be unpublished.')
    }
    setBusy(false)
  }

  let text: React.ReactNode
  let warn = false
  if (error) text = `${name}'s own page.`
  else if (!row) text = 'Reading…'
  else if (row.state === 'home' && elsewhere) {
    warn = true
    text = (
      <>
        {name}&rsquo;s address shows its home page, <a href={`${admin}/collections/pages/${elsewhere.id}`}>{elsewhere.title}</a>
        {elsewhere.setName ? ` in ${elsewhere.setName}` : ''}, so this page is never shown. A show has one page: edit that one.
      </>
    )
  } else if (row.state === 'coded') {
    warn = true
    text = `${name} has its own design, and its pages are built in code, so this page is never shown.`
  } else if (row.state === 'no-address') {
    warn = true
    text = `${name} has no address yet, so this page is not shown anywhere until it has one.`
  } else if (status === 'published') {
    text = (
      <>
        Readers see this page at <code>{row.address}</code> in place of the {label} template.
      </>
    )
  } else {
    text = `A draft: ${name} keeps the ${label} template until this page is published.`
  }

  return (
    <div className={`wuwf-template-notice${warn ? ' wuwf-template-notice--warn' : ''}`} role="note">
      <p className="wuwf-template-notice__lead">
        <strong>{name}&rsquo;s own page.</strong> {text}
      </p>
      {status === 'published' && !warn && (
        <p className="wuwf-template-notice__actions">
          <Button buttonStyle="secondary" disabled={busy} margin={false} onClick={() => void back()} size="small">
            {busy ? 'Unpublishing…' : 'Go back to the template'}
          </Button>
          {failed && (
            <span className="wuwf-template-panel__error" role="alert">
              {failed}
            </span>
          )}
        </p>
      )}
    </div>
  )
}
