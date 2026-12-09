import { describe, expect, it } from 'vitest'

import { correctionSchema, noteDate, noteOf, storyNotes } from './corrections'

const block = (fields: Record<string, unknown>) => ({ type: 'block', version: 2, format: '', fields: { blockType: 'correction', ...fields } })
const doc = (...children: unknown[]) => ({ root: { type: 'root', children } })

describe('noteOf', () => {
  it('reads a complete note and refuses an empty one or another block', () => {
    expect(noteOf({ blockType: 'correction', kind: 'update', date: '2026-12-08T12:00:00Z', text: ' The vote is Tuesday. ' })).toEqual({ kind: 'update', date: '2026-12-08T12:00:00Z', text: 'The vote is Tuesday.' })
    expect(noteOf({ blockType: 'correction', date: '2026-12-08T12:00:00Z', text: '' })).toBeNull()
    expect(noteOf({ blockType: 'pullQuote', date: 'x', text: 'y' })).toBeNull()
    expect(noteOf({ blockType: 'correction', kind: 'other', date: '2026-12-08T12:00:00Z', text: 'x' })?.kind).toBe('correction')
  })
})

describe('storyNotes', () => {
  it('finds every note in order, however deep', () => {
    const content = doc(
      { type: 'paragraph', children: [{ type: 'text', text: 'Hi' }] },
      block({ kind: 'correction', date: '2026-12-01T12:00:00Z', text: 'An earlier version misspelled a name.' }),
      { type: 'quote', children: [block({ kind: 'editorsNote', date: '2026-12-02T12:00:00Z', text: 'Note.' })] },
    )
    expect(storyNotes(content).map((n) => n.kind)).toEqual(['correction', 'editorsNote'])
    expect(storyNotes(null)).toEqual([])
  })
})

describe('correctionSchema', () => {
  it('lists only corrections', () => {
    expect(correctionSchema([{ kind: 'correction', date: '2026-12-01T12:00:00Z', text: 'Fixed.' }, { kind: 'update', date: '2026-12-02T12:00:00Z', text: 'More.' }])).toEqual([{ '@type': 'CorrectionComment', text: 'Fixed.', datePublished: '2026-12-01T12:00:00Z' }])
  })
})

describe('noteDate', () => {
  it('writes the date in station time', () => {
    expect(noteDate('2026-12-08T03:00:00Z')).toBe('Dec. 7, 2026')
    expect(noteDate('nonsense')).toBe('')
  })
})
