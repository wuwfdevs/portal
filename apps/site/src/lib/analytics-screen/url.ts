// Addresses for the Analytics screens. Pure, and safe in the browser: the toolbar builds its links with it too.

/** The parameters the screens understand; anything else in the address is dropped from the links they build. */
export const SCREEN_PARAMS = ['range', 'from', 'to', 'compare', 'env', 'section', 'author', 'tab', 'format', 'by', 'day', 'chart', 'rank'] as const
export type ScreenParam = (typeof SCREEN_PARAMS)[number]

export type ScreenParams = Partial<Record<ScreenParam, string>>

/** The screen's own parameters from an address's search parameters (one value each, strings only). */
export function screenParamsOf(search: Record<string, unknown>): ScreenParams {
  const out: ScreenParams = {}
  for (const k of SCREEN_PARAMS) {
    const v = search[k]
    const s = Array.isArray(v) ? v[0] : v
    if (typeof s === 'string' && s.length <= 40) out[k] = s
  }
  return out
}

/** `base` with `params` changed by `changes` (a null removes a parameter). Choosing a new range drops the old one's other form. */
export function hrefWith(base: string, params: ScreenParams, changes: Partial<Record<ScreenParam, string | null>>): string {
  const next: ScreenParams = { ...params }
  if ('range' in changes) {
    delete next.from
    delete next.to
  }
  if ('from' in changes || 'to' in changes) delete next.range
  for (const [k, v] of Object.entries(changes) as [ScreenParam, string | null | undefined][]) {
    if (v === null || v === undefined) delete next[k]
    else next[k] = v
  }
  const qs = new URLSearchParams()
  for (const k of SCREEN_PARAMS) if (next[k] !== undefined) qs.set(k, next[k]!)
  const q = qs.toString()
  return q ? `${base}?${q}` : base
}
