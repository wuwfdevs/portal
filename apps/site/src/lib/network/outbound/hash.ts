import { createHash } from 'node:crypto'

/** JSON with object keys sorted, so the same document always hashes the same. */
export function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(',')}]`
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${stableJson(v)}`).join(',')}}`
  }
  return JSON.stringify(value)
}

/** The hash of what would be sent. The job skips a write when it equals the last one sent. */
export const documentHash = (document: unknown): string => createHash('sha256').update(stableJson(document)).digest('hex')
