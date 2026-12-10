import type { MediaRights } from './types'

/**
 * The starting answer to "May other stations republish this?" for a picture, from its credit and source (`CDS-DISTRIBUTION.md`, section 4).
 * Pure. WUWF's own work starts at Yes; a wire or photo agency's at No (Grove's terms limit how such pictures may be passed on); anything else
 * at Unknown, which is treated as No until an editor answers. An editor's answer is never overwritten.
 */

/** Agencies and services whose pictures are licensed to WUWF, not WUWF's to pass on. Matched as whole words, case ignored. */
export const AGENCY_WORDS = [
  'AP',
  'Associated Press',
  'Getty',
  'Getty Images',
  'Reuters',
  'AFP',
  'EPA',
  'Shutterstock',
  'iStock',
  'Alamy',
  'Bloomberg',
  'USA Today',
  'Pool',
  'NPR',
  'News Service of Florida',
] as const

const word = (w: string) => new RegExp(`(^|[^\\p{L}\\p{N}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+')}($|[^\\p{L}\\p{N}])`, 'iu')
const AGENCY = AGENCY_WORDS.map(word)
const WUWF = word('WUWF')

export function rightsFromCredit(credit: string | null | undefined, source: string | null | undefined): MediaRights {
  const text = `${credit ?? ''} ${source ?? ''}`.trim()
  if (!text) return 'unknown'
  if (AGENCY.some((re) => re.test(text))) return 'no'
  if (WUWF.test(text)) return 'yes'
  return 'unknown'
}

export const isMediaRights = (v: unknown): v is MediaRights => v === 'yes' || v === 'no' || v === 'unknown'
