import type { Payload } from 'payload'

import type { ImportStore } from './import'
import type { LockGroup, Plan, StoredGame, TeamForImport, Values } from './merge'

/** The import's store, on Payload's Local API. Written with `overrideAccess: true` (a job, not a visitor); the games' own save hook still checks every game. */

const num = (v: unknown): number | null => (typeof v === 'number' ? v : v == null || v === '' ? null : Number(v))
const idOf = (v: unknown): number | string => (v && typeof v === 'object' && 'id' in v ? (v as { id: number | string }).id : (v as number | string))

type Doc = Record<string, any>

function storedOf(d: Doc): StoredGame {
  return {
    id: d.id,
    team: idOf(d.team),
    status: d.status,
    source: d.source,
    lockedFields: (d.lockedFields ?? []) as LockGroup[],
    needsReview: d.needsReview === true,
    feedValues: (d.feedValues as Record<string, unknown> | null) ?? null,
    startsAt: d.startsAt,
    endsAt: d.endsAt ?? null,
    allDay: d.allDay === true,
    opponent: d.opponent ?? null,
    eventName: d.eventName ?? null,
    homeAway: d.homeAway ?? null,
    location: d.location ?? null,
    venue: d.venue ?? null,
    uwfScore: num(d.result?.uwfScore),
    opponentScore: num(d.result?.opponentScore),
    meetSummary: d.meet?.summary ?? null,
    placement: num(d.meet?.placement),
    fieldSize: num(d.meet?.fieldSize),
    externalUrl: d.media?.externalUrl ?? null,
    mediaMode: d.media?.mode ?? null,
    ticketsUrl: d.ticketsUrl ?? null,
  }
}

/** Turns flat values into the game's fields. A group is written whole when any of its parts changed, so a partial group never reaches the save check. */
export function dataOf(set: Values, current: StoredGame | null): Doc {
  const v = { ...(current ? storedOf0(current) : {}), ...set } as Values
  const has = (...keys: string[]) => keys.some((k) => k in set)
  const data: Doc = {}
  for (const k of ['startsAt', 'endsAt', 'allDay', 'opponent', 'eventName', 'homeAway', 'location', 'venue', 'status', 'ticketsUrl'] as const) if (k in set) data[k] = set[k]
  if (has('uwfScore', 'opponentScore')) data.result = { uwfScore: v.uwfScore ?? null, opponentScore: v.opponentScore ?? null, outcome: null }
  if (has('meetSummary', 'placement', 'fieldSize')) data.meet = { summary: v.meetSummary ?? null, placement: v.placement ?? null, fieldSize: v.fieldSize ?? null }
  if (has('externalUrl', 'mediaMode')) data.media = { mode: v.mediaMode ?? 'none', externalUrl: v.externalUrl ?? null }
  return data
}

const storedOf0 = (g: StoredGame): Values => ({
  uwfScore: g.uwfScore, opponentScore: g.opponentScore, meetSummary: g.meetSummary, placement: g.placement, fieldSize: g.fieldSize, externalUrl: g.externalUrl, mediaMode: g.mediaMode,
})

export function payloadImportStore(payload: Payload, now: () => Date = () => new Date()): ImportStore {
  const base = { overrideAccess: true, depth: 0 } as const
  const cache = new Map<number | string, StoredGame>()
  return {
    async teams() {
      const { docs } = await payload.find({ collection: 'teams', limit: 200, pagination: false, ...base })
      return docs.map((t): TeamForImport => ({ id: t.id, name: t.name, kind: t.kind === 'meet' ? 'meet' : 'contest', athleticsSportId: num(t.athleticsSportId) }))
    },
    async games(ids) {
      const out = new Map<string, StoredGame>()
      for (let i = 0; i < ids.length; i += 200) {
        const { docs } = await payload.find({ collection: 'games', where: { athleticsGameId: { in: ids.slice(i, i + 200) } }, limit: 200, pagination: false, ...base })
        for (const d of docs) {
          const s = storedOf(d as Doc)
          out.set(String((d as Doc).athleticsGameId), s)
          cache.set(s.id, s)
        }
      }
      return out
    },
    async apply(plan) {
      const seenAt = now().toISOString()
      if (plan.action === 'create') {
        await payload.create({ collection: 'games', data: { team: plan.teamId, source: 'feed', athleticsGameId: plan.athleticsGameId, feedValues: plan.values, feedSeenAt: seenAt, ...dataOf(plan.values, null) } as never, ...base })
        return
      }
      const current = cache.get(plan.id) ?? null
      const review = plan.action === 'update' ? plan.review : null
      const data: Doc = { feedValues: plan.snapshot, feedSeenAt: seenAt, ...(plan.action === 'update' ? dataOf(plan.set, current) : {}) }
      if (review) {
        data.needsReview = true
        data.reviewNote = review
      }
      await payload.update({ collection: 'games', id: plan.id, data: data as never, ...base })
    },
  }
}

export type { Plan }
