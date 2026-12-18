import { toFeedGame } from './feed'
import { parseIcs } from './ics'
import { planGame, type Plan, type StoredGame, type TeamForImport } from './merge'

/**
 * The schedule import: reads the athletics site's calendar, plans each game (`merge.ts`) and hands the writes to a store. The store is the
 * database; this file holds the order of work and the counts, so it is tested with a fake one.
 */

export interface ImportStore {
  teams(): Promise<TeamForImport[]>
  games(athleticsGameIds: string[]): Promise<Map<string, StoredGame>>
  apply(plan: Extract<Plan, { action: 'create' | 'update' | 'unchanged' }>): Promise<void>
}

export interface ImportResult {
  read: number
  created: number
  updated: number
  unchanged: number
  skipped: { athleticsGameId: string; reason: string }[]
  flagged: number
  /** Games the store refused (the save checks). One bad game never stops the rest. */
  failed: { athleticsGameId: string; error: string }[]
}

export async function runImport(icsText: string, store: ImportStore): Promise<ImportResult> {
  const teams = await store.teams()
  const bySport = new Map<number, TeamForImport>()
  for (const t of teams) if (t.athleticsSportId !== null) bySport.set(t.athleticsSportId, t)
  const feed = parseIcs(icsText).map((e) => toFeedGame(e, teams.map((t) => t.name)))
  const stored = await store.games(feed.map((f) => f.athleticsGameId).filter(Boolean))

  const result: ImportResult = { read: feed.length, created: 0, updated: 0, unchanged: 0, skipped: [], flagged: 0, failed: [] }
  const seen = new Set<string>()
  for (const f of feed) {
    if (f.athleticsGameId && seen.has(f.athleticsGameId)) continue
    seen.add(f.athleticsGameId)
    const team = f.sportId !== null ? bySport.get(f.sportId) : undefined
    const plan = planGame(f, team, stored.get(f.athleticsGameId) ?? null)
    if (plan.action === 'skip') {
      result.skipped.push({ athleticsGameId: plan.athleticsGameId, reason: plan.reason })
      continue
    }
    try {
      await store.apply(plan)
    } catch (e) {
      result.failed.push({ athleticsGameId: f.athleticsGameId, error: e instanceof Error ? e.message : String(e) })
      continue
    }
    if (plan.action === 'create') result.created += 1
    else if (plan.action === 'update') {
      result.updated += 1
      if (plan.review) result.flagged += 1
    } else result.unchanged += 1
  }
  return result
}
