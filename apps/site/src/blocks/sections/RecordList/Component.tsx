import React from 'react'

import type { SectionData, SectionProps } from '../types'

export type RecordListData = SectionData

/**
 * The record's list, drawn by `components/Templates/RecordListView` (imported here, inside the async component: the registry is loaded by the Payload CLI and the view reaches the
 * card and the story components). Draws nothing when the page is drawn for no record (a template previewed on its own, the sample page) and inside Columns.
 */
export async function RecordListSection({ block, context }: SectionProps<RecordListData>) {
  if (!context.record || block.inline) return null
  const { RecordListView } = await import('@/components/Templates/RecordListView')
  return <RecordListView block={block} record={context.record} />
}
