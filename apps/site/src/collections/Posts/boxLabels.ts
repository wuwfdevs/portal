// The headers of the story's sidebar boxes, which say what a closed box holds so an editor need not open it. Pure.

type Data = Record<string, unknown> | null | undefined

export const SOURCE_LABEL: Record<string, string> = { wuwf: 'WUWF', npr: 'NPR', wire: 'Wire or partner' }

const has = (v: unknown): boolean => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)

/** "Show or series: none", "Show: episode 4", "Show: Field Note", "Show: set", "Series: set". */
export function showLine(data: Data): string {
  if (has(data?.production)) {
    if (data?.format === 'audio') return typeof data?.episodeNumber === 'number' ? `Show: episode ${data.episodeNumber}` : 'Show: episode'
    return 'Show: Field Note'
  }
  if (has(data?.series)) return 'Series: set'
  return 'Show or series: none'
}

/** "Related stories: 2" or "Related stories: none". */
export function countLine(label: string, value: unknown): string {
  const n = Array.isArray(value) ? value.length : 0
  return `${label}: ${n === 0 ? 'none' : n}`
}

export type StoryBox = 'show' | 'share' | 'related' | 'members' | 'funding' | 'source'

/** The values the headers read, from the form (dotted paths as Payload's form state names them). */
export const BOX_FIELDS = ['production', 'format', 'episodeNumber', 'series', 'distribution.share', 'relatedPosts', 'membersOnly', 'noPlacements', 'source'] as const

/** A box's header from the form's current values. */
export function boxLabel(box: StoryBox, v: Partial<Record<(typeof BOX_FIELDS)[number], unknown>>): string {
  switch (box) {
    case 'show':
      return showLine(v)
    case 'share':
      return `Share with public radio: ${v['distribution.share'] ? 'On' : 'Off'}`
    case 'related':
      return countLine('Related stories', v.relatedPosts)
    case 'members':
      return `Members only: ${v.membersOnly ? 'Yes' : 'No'}`
    case 'funding':
      return v.noPlacements ? 'Funding & sponsor messages: none on this story' : 'Funding & sponsor messages'
    case 'source':
      return `Source & brand: ${SOURCE_LABEL[v.source as string] ?? 'WUWF'}`
  }
}
