import type { FeedGame } from './feed'
import type { GameStatus } from './state'

/**
 * What the import does with each game the feed lists. Pure: it is given what the database holds and returns writes; it reads and writes nothing.
 *
 * The rule (`ROADMAP.md`, Sports): a feed change never silently overwrites a desk correction. For every field the importer would write:
 *   - the desk locked its group (`lockedFields`)           -> leave it;
 *   - the desk edited it since the feed last set it         -> leave it, and flag the game for review;
 *   - it is as the feed last set it (or the feed's own)     -> write the feed's value.
 * A game the feed no longer lists is never touched (the feed is a rolling window, not the whole season). The feed never moves a game backwards:
 * it can finish a game, never un-finish one, and never turns a game the desk marked live into scheduled.
 */

export type LockGroup = 'startsAt' | 'venue' | 'status' | 'result' | 'media'

export interface TeamForImport {
  id: number | string
  name: string
  kind: 'contest' | 'meet'
  athleticsSportId: number | null
}

/** The slice of a stored game the merge reads. */
export interface StoredGame {
  id: number | string
  team: number | string
  status: GameStatus
  source: 'feed' | 'desk'
  lockedFields: LockGroup[]
  needsReview: boolean
  /** What the feed last said, per field (`feedValues`), or null if never imported. */
  feedValues: Record<string, unknown> | null
  startsAt: string
  endsAt: string | null
  allDay: boolean
  opponent: string | null
  eventName: string | null
  homeAway: string | null
  location: string | null
  venue: string | null
  uwfScore: number | null
  opponentScore: number | null
  meetSummary: string | null
  placement: number | null
  fieldSize: number | null
  externalUrl: string | null
  mediaMode: string | null
  ticketsUrl: string | null
}

/** A flat set of values, named as `feedValues` stores them. */
export type Values = Record<string, string | number | boolean | null>

const GROUPS: Record<string, LockGroup | null> = {
  startsAt: 'startsAt', endsAt: 'startsAt', allDay: 'startsAt',
  venue: 'venue', location: 'venue',
  status: 'status',
  uwfScore: 'result', opponentScore: 'result', meetSummary: 'result', placement: 'result', fieldSize: 'result',
  externalUrl: 'media', mediaMode: 'media', ticketsUrl: 'media',
  opponent: null, eventName: null, homeAway: null,
}

const instant = (v: unknown) => (typeof v === 'string' && /\d{4}-\d{2}-\d{2}T/.test(v) ? new Date(v).getTime() : v)
const same = (a: unknown, b: unknown) => {
  const x = a === undefined || a === '' ? null : instant(a)
  const y = b === undefined || b === '' ? null : instant(b)
  return x === y
}

/** The feed's view of one game as flat values, given the team's kind. */
export function feedValuesOf(feed: FeedGame, team: Pick<TeamForImport, 'kind'>): Values {
  const meet = team.kind === 'meet'
  const hasResult = feed.result !== null || (meet && feed.extraLines.length > 0)
  // A meet's result is its placing line; a dual meet (swimming) has a score line instead, which is kept as the summary.
  const summary = !meet ? null : feed.extraLines.length ? feed.extraLines.join('; ') : feed.result ? `${feed.result.tag} ${feed.result.uwfScore}-${feed.result.opponentScore}` : null
  return {
    startsAt: feed.startsAt,
    endsAt: feed.endsAt,
    allDay: feed.allDay,
    opponent: meet ? null : feed.opponent,
    eventName: meet ? [feed.opponent, feed.note].filter(Boolean).join(' - ') || null : feed.note,
    homeAway: feed.homeAway,
    location: feed.location,
    venue: feed.venue,
    status: hasResult ? 'final' : 'scheduled',
    uwfScore: meet ? null : (feed.result?.uwfScore ?? null),
    opponentScore: meet ? null : (feed.result?.opponentScore ?? null),
    meetSummary: summary,
    placement: meet ? feed.placement : null,
    fieldSize: meet ? feed.fieldSize : null,
    externalUrl: feed.streamUrl,
    mediaMode: feed.streamUrl ? 'external' : null,
    ticketsUrl: feed.ticketsUrl,
  }
}

const storedValue = (g: StoredGame, k: string): unknown => (g as unknown as Record<string, unknown>)[k]

export type Plan =
  | { action: 'create'; athleticsGameId: string; teamId: number | string; values: Values; review: string | null }
  | { action: 'update'; id: number | string; set: Values; snapshot: Record<string, unknown>; review: string | null }
  | { action: 'unchanged'; id: number | string; snapshot: Record<string, unknown> }
  | { action: 'skip'; athleticsGameId: string; reason: string }

/** Plans one feed game against what is stored (or null if new). */
export function planGame(feed: FeedGame, team: TeamForImport | undefined, stored: StoredGame | null): Plan {
  const gid = feed.athleticsGameId
  if (!gid) return { action: 'skip', athleticsGameId: '', reason: 'no game id' }
  if (!team) return { action: 'skip', athleticsGameId: gid, reason: `no team for sport ${feed.sportId ?? 'unknown'}` }
  const feedVals = feedValuesOf(feed, team)
  const problems = [...feed.problems]
  if (team.kind === 'contest' && !feedVals.opponent) problems.push('No opponent could be read from the title.')
  if (team.kind === 'meet' && !feedVals.eventName) problems.push('No meet name could be read from the title.')

  if (!stored) {
    if (problems.length) return { action: 'skip', athleticsGameId: gid, reason: problems.join(' ') }
    return { action: 'create', athleticsGameId: gid, teamId: team.id, values: feedVals, review: null }
  }

  const locked = new Set(stored.lockedFields)
  const prev = stored.feedValues
  const set: Values = {}
  const conflicts: string[] = []
  const wanted: Values = { ...feedVals }

  // The feed finishes games; it never un-finishes them, and never turns a live game back into a scheduled one.
  if (stored.status !== 'scheduled' && wanted.status !== 'final') wanted.status = stored.status
  if (stored.status === 'final' && wanted.status !== 'final') wanted.status = 'final'
  // A game the desk has finished keeps its own score if the feed has none.
  if (stored.status === 'final' && feed.result === null && team.kind === 'contest') {
    wanted.uwfScore = stored.uwfScore
    wanted.opponentScore = stored.opponentScore
  }
  if (stored.status === 'final' && team.kind === 'meet' && wanted.meetSummary === null) {
    wanted.meetSummary = stored.meetSummary
    wanted.placement = stored.placement
    wanted.fieldSize = stored.fieldSize
  }
  if (problems.length) {
    // An entry the feed has garbled changes nothing but the flag.
    return { action: 'update', id: stored.id, set: {}, snapshot: prev ?? {}, review: problems.join(' ') }
  }

  for (const [k, next] of Object.entries(wanted)) {
    const cur = storedValue(stored, k)
    if (same(cur, next)) continue
    // The feed has not changed this since it was last read: whatever differs is the desk's doing, and not news.
    if (prev !== null && k in prev && same(prev[k], next)) continue
    const group = GROUPS[k] ?? null
    if (group && locked.has(group)) continue
    const feedSetIt = prev !== null && k in prev && same(cur, prev[k])
    // Never imported (or never saw this field): what is stored is the desk's; do not replace a value with one the desk has not seen.
    // An empty field is the desk's to fill only if the feed never gave it a value: a field the feed once set and the desk then cleared is a desk edit.
    const emptyBefore = same(cur, null) && !(prev !== null && k in prev && !same(prev[k], null))
    if (feedSetIt || emptyBefore) set[k] = next
    else conflicts.push(k)
  }

  // A game is only finished with its result: if the desk locked the result before the scores were in, a "final" from the feed would be refused on save.
  let held: string | null = null
  if (set.status === 'final') {
    const has = (k: string) => (k in set ? set[k] : storedValue(stored, k)) !== null && (k in set ? set[k] : storedValue(stored, k)) !== ''
    const complete = team.kind === 'contest' ? has('uwfScore') && has('opponentScore') : has('meetSummary')
    if (!complete) {
      delete set.status
      held = 'The athletics site lists this game as finished, but its result is locked and incomplete here. It was left as it is.'
    }
  }

  const snapshot: Record<string, unknown> = { ...(prev ?? {}) }
  for (const [k, v] of Object.entries(feedVals)) snapshot[k] = v

  const notes = [conflicts.length ? `The athletics site changed ${conflicts.join(', ')}, which the desk has edited. The desk's value was kept.` : null, held].filter(Boolean)
  const review = notes.length ? notes.join(' ') : null
  if (Object.keys(set).length === 0 && review === null) return { action: 'unchanged', id: stored.id, snapshot }
  return { action: 'update', id: stored.id, set, snapshot, review }
}
