'use client'

import { useFormFields } from '@payloadcms/ui'
import React from 'react'

import { BOX_FIELDS, boxLabel, type StoryBox } from '@/collections/Posts/boxLabels'

/**
 * The header of one of the story's sidebar boxes (a stock `collapsible`), saying what the box holds so a closed box need not be opened:
 * "Members only: No", "Share with public radio: On". Payload's collapsible takes a Label component for a header that follows the form
 * (its `label` function is given only the translator). The words are `boxLabel`, pure and tested.
 */
export const BoxLabel: React.FC<{ box: StoryBox }> = ({ box }) => {
  const text = useFormFields(([fields]) => boxLabel(box, Object.fromEntries(BOX_FIELDS.map((k) => [k, fields?.[k]?.value]))))
  return <span>{text}</span>
}
