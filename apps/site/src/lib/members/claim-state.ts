// Where a membership's claim link stands, for Member Services. Pure: callers pass `now`.

export type ClaimFields = { sentAt?: string | null; expiresAt?: string | null; claimedAt?: string | null }
export type ClaimKind = 'not-sent' | 'waiting' | 'expired' | 'connected'

const day = (iso: string): string => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago' })

/**
 * A membership is connected when it has an account (the claim link was used, or staff connected it); otherwise its link is waiting
 * until it expires, then expired; a membership whose email was never sent is "not sent". The account wins over the dates, since
 * clearing it is how staff disconnect one.
 */
export function claimKind(claim: ClaimFields | null | undefined, account: unknown, now: Date): ClaimKind {
  if (account != null && account !== '') return 'connected'
  if (!claim?.sentAt) return 'not-sent'
  if (claim.expiresAt && new Date(claim.expiresAt).getTime() <= now.getTime()) return 'expired'
  return 'waiting'
}

/** The list's "Claim" column. */
export function claimLabel(claim: ClaimFields | null | undefined, account: unknown, now: Date): string {
  switch (claimKind(claim, account, now)) {
    case 'connected':
      return claim?.claimedAt ? `Connected ${day(claim.claimedAt)}` : 'Connected'
    case 'not-sent':
      return 'Link not sent'
    case 'expired':
      return `Link expired ${day(claim!.expiresAt!)}, not used`
    case 'waiting':
      return claim?.expiresAt ? `Link sent, works until ${day(claim.expiresAt)}` : 'Link sent, not used yet'
  }
}

/**
 * The list filters for links that were sent and not used: still working (`waiting`) or past their date (`expired`), as the `where`
 * a Payload list address takes. Kept beside `claimKind` so the two say the same thing.
 */
export function unclaimedWhere(kind: 'waiting' | 'expired', now: Date): Record<string, unknown> {
  return {
    and: [
      { 'claim.sentAt': { exists: true } },
      { account: { exists: false } },
      { 'claim.expiresAt': kind === 'waiting' ? { greater_than: now.toISOString() } : { less_than_equal: now.toISOString() } },
    ],
  }
}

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
