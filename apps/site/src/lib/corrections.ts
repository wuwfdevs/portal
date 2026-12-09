// Corrections, updates and editor's notes on a story: what the Correction block holds, how it is labelled, and how a story's notes
// are found for its structured data. Pure.

export const NOTE_KINDS = ['correction', 'update', 'editorsNote'] as const
export type NoteKind = (typeof NOTE_KINDS)[number]

export const NOTE_LABELS: Record<NoteKind, string> = { correction: 'Correction', update: 'Update', editorsNote: "Editor's note" }

export type StoryNote = { kind: NoteKind; date: string; text: string }

const isKind = (v: unknown): v is NoteKind => typeof v === 'string' && (NOTE_KINDS as readonly string[]).includes(v)

/** One block's note, or null when it is not a complete Correction block. */
export function noteOf(fields: unknown): StoryNote | null {
  const f = fields as { blockType?: unknown; kind?: unknown; date?: unknown; text?: unknown } | null
  if (!f || f.blockType !== 'correction') return null
  const text = typeof f.text === 'string' ? f.text.trim() : ''
  if (!text || typeof f.date !== 'string' || !f.date) return null
  return { kind: isKind(f.kind) ? f.kind : 'correction', date: f.date, text }
}

/** Every note in a story body (a Lexical document), in the order they appear. Walks the whole tree, so a note in a list or quote is found. */
export function storyNotes(content: unknown): StoryNote[] {
  const out: StoryNote[] = []
  const walk = (node: unknown): void => {
    if (!node || typeof node !== 'object') return
    const n = node as { type?: unknown; fields?: unknown; children?: unknown; root?: unknown }
    if (n.type === 'block') {
      const note = noteOf(n.fields)
      if (note) out.push(note)
    }
    if (n.root) walk(n.root)
    if (Array.isArray(n.children)) n.children.forEach(walk)
  }
  walk(content)
  return out
}

/** A note's date as readers see it, in station time: "Dec. 8, 2026". */
export function noteDate(iso: string): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago' }).format(d).replace(/^(Jan|Feb|Aug|Sep|Oct|Nov|Dec) /, '$1. ')
}

/** schema.org `correction` entries for a story's corrections (updates and editor's notes are not corrections). */
export function correctionSchema(notes: readonly StoryNote[]): Record<string, unknown>[] {
  return notes.filter((n) => n.kind === 'correction').map((n) => ({ '@type': 'CorrectionComment', text: n.text, datePublished: n.date }))
}
