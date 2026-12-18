import { gameLabel } from './label'
import { outcomeOf, type Outcome } from './record'
import { seasonOf } from './season'
import type { GameStatus } from './state'

/**
 * The rules a game must satisfy before it is saved, and what is filled in for the editor. Pure: the save hook looks the team up and hands it in.
 * Nothing here knows about the athletics site: a game written by the import and one typed by the desk go through the same checks.
 */

export interface GameDraft {
  startsAt?: string | Date | null
  endsAt?: string | Date | null
  opponent?: string | null
  eventName?: string | null
  homeAway?: 'home' | 'away' | 'neutral' | null
  status?: GameStatus | null
  seasonLabel?: string | null
  result?: { outcome?: Outcome | null; uwfScore?: number | null; opponentScore?: number | null } | null
  meet?: { summary?: string | null } | null
}

export interface TeamFacts {
  name: string
  kind: 'contest' | 'meet'
}

export interface GameProblem {
  path: string
  message: string
}

export interface PreparedGame {
  problems: GameProblem[]
  label: string
  seasonLabel: string | null
  /** The outcome to store: the desk's, else the one the final score implies. `null` when there is none to give. */
  outcome: Outcome | null
}

const time = (v: string | Date | null | undefined) => (v ? (v instanceof Date ? v : new Date(v)).getTime() : NaN)
const isScore = (n: unknown): n is number => typeof n === 'number' && Number.isInteger(n) && n >= 0

export function prepareGame(team: TeamFacts, game: GameDraft): PreparedGame {
  const problems: GameProblem[] = []
  const status = game.status ?? 'scheduled'
  const starts = time(game.startsAt)
  if (Number.isNaN(starts)) problems.push({ path: 'startsAt', message: 'A game needs a start date.' })
  const ends = time(game.endsAt)
  if (!Number.isNaN(ends) && !Number.isNaN(starts) && ends < starts) problems.push({ path: 'endsAt', message: 'The end cannot be before the start.' })

  const opponent = (game.opponent ?? '').trim()
  const eventName = (game.eventName ?? '').trim()
  if (team.kind === 'contest' && opponent === '') problems.push({ path: 'opponent', message: `${team.name} plays head-to-head: name the opponent.` })
  if (team.kind === 'meet' && eventName === '') problems.push({ path: 'eventName', message: `${team.name} competes in meets: name the meet.` })

  const uwf = game.result?.uwfScore
  const them = game.result?.opponentScore
  let outcome: Outcome | null = game.result?.outcome ?? null
  if (team.kind === 'contest') {
    if (status === 'final') {
      if (!isScore(uwf) || !isScore(them)) problems.push({ path: 'result.uwfScore', message: 'A final game needs both scores (whole numbers, 0 or more).' })
      else outcome = outcome ?? outcomeOf(uwf, them)
    }
  } else if (status === 'final' && (game.meet?.summary ?? '').trim() === '') {
    problems.push({ path: 'meet.summary', message: 'A finished meet needs its result in a line, e.g. "Women 4th of 12".' })
  }
  if (status !== 'final') outcome = outcome ?? null

  return {
    problems,
    label: gameLabel(team.name, { opponent: opponent || eventName, homeAway: game.homeAway, startsAt: game.startsAt ?? '', eventName }),
    seasonLabel: (game.seasonLabel ?? '').trim() || (Number.isNaN(starts) ? null : seasonOf(starts)),
    outcome,
  }
}

/** Whether a save changed what readers see of the game's progress, so `statusUpdatedAt` should move. */
export function progressChanged(before: GameDraft | null | undefined, after: GameDraft): boolean {
  if (!before) return true
  if ((before.status ?? 'scheduled') !== (after.status ?? 'scheduled')) return true
  const a = before.result
  const b = after.result
  return a?.uwfScore !== b?.uwfScore || a?.opponentScore !== b?.opponentScore || a?.outcome !== b?.outcome
}

/**
 * Whether the outcome stored with a game is one the save derived from the score, now out of date. The save stores the outcome it derives, so on the
 * next edit it comes back looking like the desk's own: when the scores changed and the outcome was not, it is re-derived. A desk that changes the
 * outcome itself (a forfeit) changes it, and it stands.
 */
export function outcomeIsStale(before: GameDraft | null | undefined, after: GameDraft): boolean {
  if (!before) return false
  const scoresChanged = before.result?.uwfScore !== after.result?.uwfScore || before.result?.opponentScore !== after.result?.opponentScore
  return scoresChanged && (after.result?.outcome ?? null) === (before.result?.outcome ?? null)
}
