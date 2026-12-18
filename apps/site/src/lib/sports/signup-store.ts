import configPromise from '@payload-config'
import { getPayload } from 'payload'

import type { SportsSignup } from '@/payload-types'

import { cleanEmail, isKind, isToken, newToken, type SignupKind, type SignupRow } from './signups'

const rowOf = (s: SportsSignup): SignupRow => ({
  id: s.id, kind: s.kind as SignupKind, email: s.email, token: s.token,
  confirmedAt: s.confirmedAt ?? null, unsubscribedAt: s.unsubscribedAt ?? null, lastSentAt: s.lastSentAt ?? null,
  teamId: typeof s.team === 'object' && s.team ? s.team.id : (s.team as number | null | undefined) ?? null,
  gameId: typeof s.game === 'object' && s.game ? s.game.id : (s.game as number | null | undefined) ?? null,
})

export type CreateResult = { ok: true; token: string; already: boolean } | { ok: false; reason: 'email' | 'kind' | 'target' }

/**
 * Records a signup that is waiting for the reader to confirm. The same address asking again for the same thing gets the same token (a repeat is not a second
 * row) and, if it had been ended, starts over unconfirmed. Local API with system access, because nothing public may read or write these.
 */
export async function createSignup(input: { email: unknown; kind: unknown; teamId?: number | null; gameId?: number | null }): Promise<CreateResult> {
  const email = cleanEmail(input.email)
  if (!email) return { ok: false, reason: 'email' }
  if (!isKind(input.kind)) return { ok: false, reason: 'kind' }
  const kind = input.kind
  const teamId = kind === 'alerts' ? input.teamId ?? null : null
  const gameId = kind === 'reminder' ? input.gameId ?? null : null
  if ((kind === 'alerts' && !teamId) || (kind === 'reminder' && !gameId)) return { ok: false, reason: 'target' }
  const payload = await getPayload({ config: configPromise })
  const existing = await payload.find({
    collection: 'sports-signups', depth: 0, limit: 1, overrideAccess: true,
    where: { and: [{ email: { equals: email } }, { kind: { equals: kind } }, ...(teamId ? [{ team: { equals: teamId } }] : []), ...(gameId ? [{ game: { equals: gameId } }] : [])] },
  })
  const found = existing.docs[0]
  if (found) {
    const live = found.confirmedAt && !found.unsubscribedAt
    if (!live) await payload.update({ collection: 'sports-signups', id: found.id, data: { confirmedAt: null, unsubscribedAt: null, lastSentAt: null }, overrideAccess: true })
    return { ok: true, token: found.token, already: Boolean(live) }
  }
  const token = newToken()
  await payload.create({ collection: 'sports-signups', data: { email, kind, token, ...(teamId ? { team: teamId } : {}), ...(gameId ? { game: gameId } : {}) }, overrideAccess: true })
  return { ok: true, token, already: false }
}

/** Confirms (or ends) a signup by its token. Returns what it was, so the page can say so. */
export async function settleSignup(token: unknown, action: 'confirm' | 'unsubscribe'): Promise<SignupRow | null> {
  if (!isToken(token)) return null
  const payload = await getPayload({ config: configPromise })
  const found = await payload.find({ collection: 'sports-signups', depth: 0, limit: 1, overrideAccess: true, where: { token: { equals: token } } })
  const s = found.docs[0]
  if (!s) return null
  const now = new Date().toISOString()
  const updated = await payload.update({
    collection: 'sports-signups', id: s.id, overrideAccess: true, depth: 0,
    data: action === 'confirm' ? { confirmedAt: s.confirmedAt ?? now, unsubscribedAt: null } : { unsubscribedAt: s.unsubscribedAt ?? now },
  })
  return rowOf(updated)
}

export async function liveSignups(kind: SignupKind): Promise<SignupRow[]> {
  const payload = await getPayload({ config: configPromise })
  const found = await payload.find({
    collection: 'sports-signups', depth: 0, limit: 5000, pagination: false, overrideAccess: true,
    where: { and: [{ kind: { equals: kind } }, { confirmedAt: { exists: true } }, { unsubscribedAt: { exists: false } }] },
  })
  return found.docs.map(rowOf)
}

export async function markSent(id: number, at: Date): Promise<void> {
  const payload = await getPayload({ config: configPromise })
  await payload.update({ collection: 'sports-signups', id, data: { lastSentAt: at.toISOString() }, overrideAccess: true })
}
