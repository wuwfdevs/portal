'use client'

import { useFormFields } from '@payloadcms/ui'
import React from 'react'

import { isTemplateSetId } from '@/lib/page-sets/registry'
import { ARRANGEMENTS, type FixedRow } from '@/lib/page-templates/arrangement'

/**
 * The rows a template fixes, drawn where they fall among the editor's sections (board 29f): the head before them, the list and its places between "Above the list" and "Below
 * the list", a fellowship's explanation at the end. They are drawn by the template from the record and the set, so they are shown locked: an editor sees where the sections go
 * without being able to move or remove what says whose page it is. Nothing on a page outside a template set.
 */
export function TemplateRows({ zone }: { zone: 'top' | 'middle' | 'end' }) {
  const set = useFormFields(([fields]) => fields.pageSet?.value)
  const template = useFormFields(([fields]) => fields.template?.value)
  if (!isTemplateSetId(set) || template !== 'sections') return null
  const rows = ARRANGEMENTS[set][zone]
  if (rows.length === 0) return null
  return (
    <ul aria-label="Drawn by the template" className="wuwf-template-rows">
      {rows.map((row) => (
        <Row key={row.title} row={row} />
      ))}
    </ul>
  )
}

function Row({ row }: { row: FixedRow }) {
  return (
    <li className="wuwf-template-rows__row">
      <svg aria-hidden="true" className="wuwf-template-rows__lock" focusable="false" height="14" viewBox="0 0 16 16" width="14">
        <path d="M4.5 7V5a3.5 3.5 0 0 1 7 0v2M3.5 7h9v7h-9z" fill="none" stroke="currentColor" strokeWidth="1.5" />
      </svg>
      <span className="wuwf-template-rows__title">{row.title}</span>
      <span className="wuwf-template-rows__note">{row.note}</span>
      <span className="sr-only">(drawn by the template; it cannot be moved or removed)</span>
    </li>
  )
}

export const TemplateRowsTop = () => <TemplateRows zone="top" />
export const TemplateRowsMiddle = () => <TemplateRows zone="middle" />
export const TemplateRowsEnd = () => <TemplateRows zone="end" />

/** The label of the page's sections: "Above the list" on a template that has a list, "Sections" everywhere else. */
export function SectionsLabel() {
  const set = useFormFields(([fields]) => fields.pageSet?.value)
  const label = isTemplateSetId(set) ? ARRANGEMENTS[set].above : 'Sections'
  return <span className="field-label wuwf-sections-label">{label}</span>
}
