import React from 'react'

import type { CorrectionBlock as CorrectionBlockProps } from '@/payload-types'

import { NOTE_LABELS, noteDate, noteOf } from '@/lib/corrections'
import { cn } from '@/utilities/ui'

/** A dated note set apart from the story's text: "Correction · Dec. 8, 2026". Draws nothing when the note is empty. */
export const CorrectionBlock: React.FC<CorrectionBlockProps & { className?: string }> = ({ className, ...fields }) => {
  const note = noteOf({ ...fields, blockType: 'correction' })
  if (!note) return null
  const date = noteDate(note.date)
  return (
    <aside aria-label={NOTE_LABELS[note.kind]} className={cn('not-prose my-6 rounded-sm border-l-4 border-rule-strong bg-surface-2 p-4 font-sans text-base text-ink', className)}>
      <p className="text-sm font-bold uppercase tracking-widest text-ink-3">
        {NOTE_LABELS[note.kind]}
        {date && (
          <>
            {' · '}
            <time dateTime={note.date}>{date}</time>
          </>
        )}
      </p>
      <p className="mt-1 whitespace-pre-line">{note.text}</p>
    </aside>
  )
}
