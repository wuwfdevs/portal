import type { Payload } from 'payload'

import type { BoxCandidate, ResultsStore, StandingsTarget } from './results-import'
import type { ParsedStandings } from './results'

/** The results import's store, on Payload's Local API (`overrideAccess: true`: a job, not a visitor). */
const HOUR = 3_600_000
const DAY = 24 * HOUR
const num = (v: unknown): number | null => (typeof v === 'number' ? v : v == null || v === '' ? null : Number(v))

/** Whether a final game's box score is due: never tried; or tried with nothing to show, six hours ago; or still fresh enough that the league may correct it. Pure, tested. */
export function boxScoreDue(g: { hasBoxScore: boolean; triedAt: string | null; startsAt: string }, now: Date): boolean {
  if (!g.triedAt) return true
  const age = now.getTime() - new Date(g.triedAt).getTime()
  if (!g.hasBoxScore) return age >= 6 * HOUR
  return now.getTime() - new Date(g.startsAt).getTime() < 3 * DAY && age >= 6 * HOUR
}

export function payloadResultsStore(payload: Payload, now: () => Date = () => new Date()): ResultsStore {
  const base = { overrideAccess: true, depth: 1 } as const
  return {
    async boxScoreCandidates(limit) {
      const since = new Date(now().getTime() - 30 * DAY).toISOString()
      const { docs } = await payload.find({
        collection: 'games', limit: 150, pagination: false, sort: '-startsAt', ...base,
        where: { and: [{ status: { equals: 'final' } }, { athleticsGameId: { exists: true } }, { startsAt: { greater_than: since } }, { or: [{ boxScoreSource: { not_equals: 'desk' } }, { boxScoreSource: { exists: false } }] }] },
      })
      const out: BoxCandidate[] = []
      for (const d of docs as Record<string, any>[]) {
        const team = d.team && typeof d.team === 'object' ? d.team : null
        if (!team?.slug || !d.athleticsGameId) continue
        const hasBoxScore = Array.isArray(d.boxScore?.tables ?? d.boxScore) && (d.boxScore?.tables ?? d.boxScore).length > 0
        if (!boxScoreDue({ hasBoxScore, triedAt: d.boxScoreUpdatedAt ?? null, startsAt: d.startsAt }, now())) continue
        out.push({ id: d.id, athleticsGameId: String(d.athleticsGameId), teamSlug: team.slug, startsAt: d.startsAt, uwfScore: num(d.result?.uwfScore), opponentScore: num(d.result?.opponentScore) })
        if (out.length >= limit) break
      }
      return out
    },
    async saveBoxScore(gameId, tables, at) {
      await payload.update({ collection: 'games', id: gameId, data: { boxScore: tables, boxScoreSource: 'official', boxScoreUpdatedAt: at.toISOString() } as never, ...base })
    },
    async markBoxScoreTried(gameId, at) {
      await payload.update({ collection: 'games', id: gameId, data: { boxScoreUpdatedAt: at.toISOString() } as never, ...base })
    },
    async standingsTargets() {
      const { docs } = await payload.find({ collection: 'teams', limit: 200, pagination: false, where: { active: { equals: true } }, ...base })
      return docs.flatMap((t): StandingsTarget[] => (t.conference ? [{ teamId: t.id, teamSlug: t.slug, conference: t.conference }] : []))
    },
    async saveStandings(teamId, parsed: ParsedStandings, sourceUrl, at) {
      const found = await payload.find({ collection: 'standings', limit: 1, pagination: false, where: { and: [{ team: { equals: teamId } }, { seasonLabel: { equals: parsed.seasonLabel } }] }, ...base })
      const existing = found.docs[0] as Record<string, any> | undefined
      if (existing?.source === 'desk') return 'kept-desk'
      const columns = parsed.columns.map((label) => ({ label }))
      const rows = parsed.rows.map((r) => ({ school: r.school, cells: r.cells.map((value) => ({ value })) }))
      const team = await payload.findByID({ collection: 'teams', id: teamId, ...base })
      const conference = team.conference ?? ''
      if (existing) {
        const same = JSON.stringify((existing.columns ?? []).map((c: any) => c.label)) === JSON.stringify(parsed.columns) &&
          JSON.stringify((existing.rows ?? []).map((r: any) => [r.school, ...(r.cells ?? []).map((c: any) => c.value)])) === JSON.stringify(parsed.rows.map((r) => [r.school, ...r.cells]))
        // An unchanged table still says when it was last read, so a reader can tell "not changed" from "not checked".
        await payload.update({ collection: 'standings', id: existing.id, data: same ? { fetchedAt: at.toISOString() } : { columns, rows, source: 'feed', sourceUrl, fetchedAt: at.toISOString() } as never, ...base })
        return same ? 'unchanged' : 'updated'
      }
      await payload.create({ collection: 'standings', data: { team: teamId, seasonLabel: parsed.seasonLabel, conference, highlight: 'West Florida', columns, rows, source: 'feed', sourceUrl, fetchedAt: at.toISOString() } as never, ...base })
      return 'created'
    },
  }
}
