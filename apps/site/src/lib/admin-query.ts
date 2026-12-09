// An admin list address's filter, as Payload's list view reads it from the query string. Pure.

/** A `where` as the bracketed query a Payload list address reads (`where[and][0][account][exists]=false`). */
export function whereQuery(where: Record<string, unknown>): string {
  const parts: string[] = []
  const walk = (value: unknown, key: string): void => {
    if (value !== null && typeof value === 'object') {
      for (const [k, v] of Object.entries(value as Record<string, unknown>)) walk(v, `${key}[${k}]`)
      return
    }
    parts.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
  }
  walk(where, 'where')
  return parts.join('&')
}
