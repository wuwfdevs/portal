import type { Block } from 'payload'

import { NOTE_KINDS, NOTE_LABELS } from '../../lib/corrections'

/**
 * A correction, an update or an editor's note on a story, set apart from the text and dated (owner, 2026-12-08: a block, not a
 * field, so the note sits where it belongs: usually at the top or the foot). A story's corrections are also listed in its structured
 * data (`lib/corrections.ts`), so a search engine sees them. Plain words only: a note says what changed, it does not carry media.
 */
export const Correction: Block = {
  slug: 'correction',
  interfaceName: 'CorrectionBlock',
  labels: { singular: 'Correction or note', plural: 'Corrections and notes' },
  fields: [
    {
      type: 'row',
      fields: [
        {
          name: 'kind',
          type: 'select',
          required: true,
          defaultValue: 'correction',
          options: NOTE_KINDS.map((value) => ({ label: NOTE_LABELS[value], value })),
          admin: { width: '50%', description: 'A correction fixes something the story got wrong; an update adds what has happened since.' },
        },
        {
          name: 'date',
          type: 'date',
          required: true,
          defaultValue: () => new Date().toISOString(),
          admin: { width: '50%', date: { pickerAppearance: 'dayOnly' }, description: 'When the story was changed.' },
        },
      ],
    },
    {
      name: 'text',
      type: 'textarea',
      required: true,
      label: 'What changed',
      admin: { description: 'For example: "An earlier version of this story misspelled the commissioner\'s name."' },
    },
  ],
}
