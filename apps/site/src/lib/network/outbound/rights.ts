import type { MediaRights } from './types'

/**
 * The starting answer to "May other stations republish this?" for a picture, from its credit and source (`CDS-DISTRIBUTION.md`, section 4).
 * Pure. A wire or photo agency's picture starts at No (Grove's terms limit how such pictures may be passed on); everything else starts at Yes,
 * including a credit that names no one we know and an empty one (owner, 2026-12-10: an unknown credit shares). An editor's answer is never
 * overwritten; an editor who answers Not known sends the picture restricted.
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

export function rightsFromCredit(credit: string | null | undefined, source: string | null | undefined): MediaRights {
  const text = `${credit ?? ''} ${source ?? ''}`
  return AGENCY.some((re) => re.test(text)) ? 'no' : 'yes'
}

export const isMediaRights = (v: unknown): v is MediaRights => v === 'yes' || v === 'no' || v === 'unknown'
