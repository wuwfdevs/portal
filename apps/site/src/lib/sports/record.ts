/**
 * A team's record, derived from its finished games. It is never typed in or stored: a record that is typed is a second copy that drifts from the schedule.
 * Only head-to-head games count (a meet has no win or loss), only `final` games with an outcome, and a game the desk has not confirmed does not move it.
 */

export type Outcome = 'win' | 'loss' | 'tie'

export interface RecordGame {
  kind?: 'contest' | 'meet' | null
  status: string
  outcome?: Outcome | null
  isConference?: boolean | null
}

export interface TeamRecord {
  wins: number
  losses: number
  ties: number
  confWins: number
  confLosses: number
  confTies: number
}

export const emptyRecord = (): TeamRecord => ({ wins: 0, losses: 0, ties: 0, confWins: 0, confLosses: 0, confTies: 0 })

export function recordOf(games: readonly RecordGame[]): TeamRecord {
  const r = emptyRecord()
  for (const g of games) {
    if ((g.kind ?? 'contest') !== 'contest' || g.status !== 'final' || !g.outcome) continue
    if (g.outcome === 'win') {
      r.wins++
      if (g.isConference) r.confWins++
    } else if (g.outcome === 'loss') {
      r.losses++
      if (g.isConference) r.confLosses++
    } else {
      r.ties++
      if (g.isConference) r.confTies++
    }
  }
  return r
}

/** "7-3", or "7-3-1" with a tie. The dash is a hyphen: a record is a code, and the boards set it in the score face. */
export function formatRecord(w: number, l: number, t = 0): string {
  return t > 0 ? `${w}-${l}-${t}` : `${w}-${l}`
}

/** The outcome a final score implies; the desk can still override it (a forfeit). `null` for a missing score. */
export function outcomeOf(uwf: number | null | undefined, opponent: number | null | undefined): Outcome | null {
  if (typeof uwf !== 'number' || typeof opponent !== 'number') return null
  return uwf > opponent ? 'win' : uwf < opponent ? 'loss' : 'tie'
}
