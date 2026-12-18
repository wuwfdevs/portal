/**
 * How a game reads on the public pages (WUWF Sports). Pure: plain objects in, words out. Times are station time (Central).
 * Nothing here decides what is true about a game; `state.ts` and the stored fields do. This only says it well.
 */
import { stateOf, type GameState, type GameStatus } from './state'

const TZ = 'America/Chicago'

export type MediaMode = 'wuwf-video' | 'embed' | 'external' | 'audio' | 'none'

/** A game as the pages receive it: plain JSON, dates as ISO strings, so it can pass through a cache. */
export interface GameView {
  id: number
  teamId: number
  teamName: string
  teamSlug: string
  kind: 'contest' | 'meet'
  opponent: string | null
  eventName: string | null
  homeAway: 'home' | 'away' | 'neutral' | null
  startsAt: string
  allDay: boolean
  status: GameStatus
  statusUpdatedAt: string | null
  venue: string | null
  location: string | null
  isConference: boolean
  uwfScore: number | null
  opponentScore: number | null
  outcome: 'win' | 'loss' | 'tie' | null
  note: string | null
  periods: { label: string; uwf: number; opponent: number }[]
  meetSummary: string | null
  mediaMode: MediaMode
  externalUrl: string | null
  externalLabel: string | null
  audioChannel: string | null
  ticketsUrl: string | null
  boxScore: BoxTable[]
  boxScoreSource: 'official' | 'desk' | null
  gameDay: { doors: string | null; parking: string | null; students: string | null }
}

export interface BoxTable {
  title: string
  columns: string[]
  rows: string[][]
}

const fmt = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, ...o })
const dayFmt = fmt({ weekday: 'short', month: 'short', day: 'numeric' })
const longDayFmt = fmt({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' })
const timeFmt = fmt({ hour: 'numeric', minute: '2-digit' })
const ymdFmt = fmt({ year: 'numeric', month: '2-digit', day: '2-digit' })

const at = (iso: string): Date => new Date(iso)

/** "Wed, Dec 16". */
export const dayLabel = (iso: string): string => dayFmt.format(at(iso))
/** "Wednesday, December 16, 2026". */
export const longDayLabel = (iso: string): string => longDayFmt.format(at(iso))
/** "7:00 PM", or "All day" for an all-day event (those are held at noon UTC and have no time to show). */
export const timeLabel = (g: Pick<GameView, 'startsAt' | 'allDay'>): string => (g.allDay ? 'All day' : timeFmt.format(at(g.startsAt)).replace(/\s/g, ' '))
/** The station's calendar date, "2026-12-16". Used to tell "today" from "tomorrow". */
export const stationDate = (iso: string | Date): string => {
  const parts = Object.fromEntries(ymdFmt.formatToParts(typeof iso === 'string' ? at(iso) : iso).map((p) => [p.type, p.value]))
  return `${parts.year}-${parts.month}-${parts.day}`
}
/** An all-day event is held at noon UTC, which is still the same calendar day in Central time. */
export const isToday = (g: Pick<GameView, 'startsAt'>, now: Date): boolean => stationDate(g.startsAt) === stationDate(now)

/** "vs. Jacksonville", "at Troy", "Tiger Invitational". */
export function versus(g: Pick<GameView, 'kind' | 'opponent' | 'eventName' | 'homeAway'>): string {
  if (g.kind === 'meet') return g.eventName?.trim() || g.opponent?.trim() || 'Meet'
  const who = g.opponent?.trim() || 'Opponent to be announced'
  return `${g.homeAway === 'away' ? 'at' : 'vs.'} ${who}`
}

/** "Women's Basketball vs. Queens". */
export const titleOf = (g: Pick<GameView, 'teamName' | 'kind' | 'opponent' | 'eventName' | 'homeAway'>): string => `${g.teamName} ${g.kind === 'meet' ? '· ' : ''}${versus(g)}`

/** "W 87–69" with West Florida first, a meet's own summary, or null when there is no result to show. */
export function resultLine(g: Pick<GameView, 'kind' | 'status' | 'outcome' | 'uwfScore' | 'opponentScore' | 'meetSummary'>): string | null {
  if (g.status !== 'final') return null
  if (g.kind === 'meet') return g.meetSummary?.trim() || null
  if (g.uwfScore === null || g.opponentScore === null) return null
  const letter = g.outcome === 'win' ? 'W' : g.outcome === 'loss' ? 'L' : g.outcome === 'tie' ? 'T' : ''
  return `${letter ? `${letter} ` : ''}${g.uwfScore}–${g.opponentScore}`
}

export const stateOfGame = (g: Pick<GameView, 'status' | 'startsAt' | 'statusUpdatedAt' | 'allDay'>, now: Date): GameState => stateOf(g, now)

/** The badge on a game: what a reader needs to know first. */
export function badgeOf(state: GameState): { label: string; tone: 'live' | 'final' | 'plain' | 'warn' } {
  switch (state.kind) {
    case 'live': return { label: 'Live', tone: 'live' }
    case 'check-back': return { label: 'In progress', tone: 'warn' }
    case 'final': return { label: 'Final', tone: 'final' }
    case 'postponed': return { label: 'Postponed', tone: 'warn' }
    case 'canceled': return { label: 'Canceled', tone: 'warn' }
    case 'suspended': return { label: 'Suspended', tone: 'warn' }
    default: return { label: 'Upcoming', tone: 'plain' }
  }
}

/**
 * How to watch and listen, in the words a reader needs. Official university broadcasts stay labeled as the broadcaster's: WUWF names who carries
 * the video, and says "WUWF" only for what WUWF itself puts on air.
 */
export function mediaChips(g: Pick<GameView, 'mediaMode' | 'externalLabel' | 'audioChannel'>): string[] {
  const chips: string[] = []
  if (g.mediaMode === 'wuwf-video') chips.push('Video on WUWF')
  if (g.mediaMode === 'embed') chips.push(g.externalLabel ? `Video from ${g.externalLabel}` : 'Video on this page')
  if (g.mediaMode === 'external') chips.push(g.externalLabel ? `Video on ${g.externalLabel}` : 'Video elsewhere')
  if (g.mediaMode === 'audio' || g.audioChannel) chips.push('Audio on WUWF')
  return chips
}

/** Where a game happens, "UWF Field House · Pensacola, Fla.". */
export const placeOf = (g: Pick<GameView, 'venue' | 'location'>): string | null => [g.venue, g.location].filter((s): s is string => Boolean(s?.trim())).join(' · ') || null

/** "Home", "Away", "Neutral site", or null. */
export const siteOf = (g: Pick<GameView, 'homeAway'>): string | null => (g.homeAway === 'home' ? 'Home' : g.homeAway === 'away' ? 'Away' : g.homeAway === 'neutral' ? 'Neutral site' : null)

/** Splits games into what to show first: the one in progress or just finished, and the next few. `now` is the reader's clock. */
export function pickFeature(games: readonly GameView[], now: Date): { featured: GameView | null; upcoming: GameView[]; recent: GameView[] } {
  const sorted = [...games].sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
  const states = new Map(sorted.map((g) => [g.id, stateOfGame(g, now)]))
  const live = sorted.find((g) => states.get(g.id)?.kind === 'live')
  const recentFinal = [...sorted].reverse().find((g) => {
    const s = states.get(g.id)
    return s?.kind === 'final' && s.recent
  })
  const upcoming = sorted.filter((g) => states.get(g.id)?.kind === 'upcoming' && Date.parse(g.startsAt) >= now.getTime() - 3 * 3600_000)
  const recent = sorted.filter((g) => states.get(g.id)?.kind === 'final').reverse()
  const today = upcoming.find((g) => isToday(g, now))
  return { featured: live ?? recentFinal ?? today ?? null, upcoming, recent }
}
