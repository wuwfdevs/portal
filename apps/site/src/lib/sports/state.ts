/**
 * What a game is to a reader right now (WUWF Sports; the score strip, the game band, the game center). Pure: no Payload, no React, no clock of its own.
 *
 * One rule matters more than the rest: **the site never shows LIVE it cannot vouch for.** A game stays "live" only while someone (the desk, or a feed we
 * are licensed to read) has touched it recently. Once its last update is older than `STALE_LIVE_MS`, the reader is told to look at the game center
 * instead of being shown a score that stopped moving. A game that was never marked live is never promoted to live by the clock.
 */

export const GAME_STATUSES = ['scheduled', 'live', 'final', 'postponed', 'canceled', 'suspended'] as const
export type GameStatus = (typeof GAME_STATUSES)[number]

export const GAME_STATUS_LABELS: Readonly<Record<GameStatus, string>> = {
  scheduled: 'Scheduled',
  live: 'Live',
  final: 'Final',
  postponed: 'Postponed',
  canceled: 'Canceled',
  suspended: 'Suspended',
}

/** How long a "live" game may go without any update before the site stops calling it live. */
export const STALE_LIVE_MS = 25 * 60 * 1000

/** A game that has not been over for long is still "tonight", not "yesterday": the window the strip keeps a finished game up. */
export const RECENT_FINAL_MS = 36 * 60 * 60 * 1000

export interface GameStateInput {
  status: GameStatus
  startsAt: Date | string | number
  /** When the status or score last changed (set by the game's save hook). */
  statusUpdatedAt?: Date | string | number | null
  allDay?: boolean | null
}

export type GameState =
  | { kind: 'upcoming' }
  | { kind: 'live' }
  /** Marked live, but nothing has touched it for too long: say so and point at the game center. */
  | { kind: 'check-back' }
  | { kind: 'final'; recent: boolean }
  | { kind: 'postponed' }
  | { kind: 'canceled' }
  | { kind: 'suspended' }

const ms = (v: Date | string | number | null | undefined): number | null => {
  if (v === null || v === undefined) return null
  const t = v instanceof Date ? v.getTime() : typeof v === 'number' ? v : Date.parse(v)
  return Number.isFinite(t) ? t : null
}

export function stateOf(game: GameStateInput, now: Date | number): GameState {
  const at = now instanceof Date ? now.getTime() : now
  switch (game.status) {
    case 'live': {
      const touched = ms(game.statusUpdatedAt) ?? ms(game.startsAt)
      if (touched === null || at - touched > STALE_LIVE_MS) return { kind: 'check-back' }
      return { kind: 'live' }
    }
    case 'final': {
      const started = ms(game.startsAt)
      const touched = ms(game.statusUpdatedAt) ?? started
      return { kind: 'final', recent: touched !== null && at - touched <= RECENT_FINAL_MS }
    }
    case 'postponed':
      return { kind: 'postponed' }
    case 'canceled':
      return { kind: 'canceled' }
    case 'suspended':
      return { kind: 'suspended' }
    default:
      return { kind: 'upcoming' }
  }
}
