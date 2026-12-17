/** A link on a game (the other broadcaster's page, tickets): an https address and nothing else. A game's links are shown to readers and followed off the site. */
export function httpsUrlOrNull(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const v = value.trim()
  if (v === '' || /[\s<>"'`\\]/.test(v)) return null
  try {
    const u = new URL(v)
    return u.protocol === 'https:' && u.hostname.includes('.') ? u.toString() : null
  } catch {
    return null
  }
}

export function validateHttpsUrl(value: unknown): true | string {
  if (value === undefined || value === null || value === '') return true
  return httpsUrlOrNull(value) ? true : 'Use a full https address, e.g. https://example.com/page.'
}
