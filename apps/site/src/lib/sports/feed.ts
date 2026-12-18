import { httpsUrlOrNull } from './links'
import type { IcsEvent } from './ics'

/**
 * One calendar event, read as a game: the facts the feed states and nothing it does not. Pure.
 *
 * What the feed's lines mean (checked against the athletics site's calendar, Dec 2026): `UID` is `vcal_<game id>-<host>`; the URL carries `game_id` and
 * `sport_id`; the summary is `[tag] University of West Florida <team> (vs|at) <opponent> - <note>` (the `[tag]` appears once there is a result:
 * W, L or T, and N for a meet with no win or loss); the description repeats the summary, then a result line (`W 87-69`: our score first, so a W has the
 * larger number first and an L the smaller), `Streaming Video:` and `Tickets:` links, or, for a meet, a placing like `1st of 14 Teams`.
 * Whether a game is a conference game, who its neutral-site opponent is and the live score are NOT in the feed.
 */

export interface FeedGame {
  athleticsGameId: string
  sportId: number | null
  startsAt: string
  endsAt: string | null
  allDay: boolean
  /** The parts of the summary after the team's name. */
  opponent: string | null
  homeAway: 'home' | 'away' | 'neutral' | null
  /** The part after the opponent's name (" - Greek Night"), or the whole remainder for a meet. */
  note: string | null
  location: string | null
  venue: string | null
  result: { uwfScore: number; opponentScore: number; tag: 'W' | 'L' | 'T' } | null
  /** Lines of the description that are not a link or a score: a meet's placing. */
  extraLines: string[]
  placement: number | null
  fieldSize: number | null
  streamUrl: string | null
  ticketsUrl: string | null
  /** What could not be read. The importer holds such a game for the desk rather than guess. */
  problems: string[]
}

function lastDay(endExclusive: string, start: string): string | null {
  const d = new Date(`${endExclusive}T12:00:00.000Z`)
  d.setUTCDate(d.getUTCDate() - 1)
  const iso = d.toISOString()
  return iso.slice(0, 10) > start ? iso : null
}

const PREFIX = /^\s*(?:\[([WLTN])\]\s*)?(?:University of West Florida\s+)?/i
const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase()

/** Splits the summary into what follows the team's name. `teamNames` are the names editors gave our teams; the longest that starts the title wins. */
export function splitSummary(summary: string, teamNames: string[]): { tag: string | null; rest: string; teamMatched: boolean } {
  const m = PREFIX.exec(summary)
  const tag = m?.[1]?.toUpperCase() ?? null
  const body = summary.slice(m?.[0].length ?? 0).replace(/\s+/g, ' ').trim()
  const lower = body.toLowerCase()
  const hit = [...teamNames].map((n) => norm(n)).filter((n) => n && (lower === n || lower.startsWith(`${n} `))).sort((a, b) => b.length - a.length)[0]
  if (hit) return { tag, rest: body.slice(hit.length).trim(), teamMatched: true }
  return { tag, rest: body, teamMatched: false }
}

export function toFeedGame(ev: IcsEvent, teamNames: string[] = []): FeedGame {
  const problems: string[] = []
  const idM = /^vcal_(\d+)-/.exec(ev.uid) ?? /game_id=(\d+)/.exec(ev.url)
  if (!idM) problems.push('No game id in the feed entry.')
  const sportM = /sport_id=(\d+)/.exec(ev.url)

  const { rest, teamMatched } = splitSummary(ev.summary, teamNames)
  let opponent: string | null = null
  let note: string | null = null
  let homeAway: FeedGame['homeAway'] = null
  let remainder = rest
  const vsAt = /^(vs\.?|at)\s+(.*)$/i.exec(rest) ?? (teamMatched ? null : /^.*?\s(vs\.?|at)\s+(.*)$/i.exec(rest))
  if (vsAt) {
    homeAway = vsAt[1]!.toLowerCase() === 'at' ? 'away' : 'home'
    remainder = vsAt[2]!
  }
  const dash = remainder.indexOf(' - ')
  if (dash >= 0) {
    opponent = remainder.slice(0, dash).trim()
    note = remainder.slice(dash + 3).trim() || null
  } else opponent = remainder.trim() || null

  let location: string | null = null
  let venue: string | null = null
  if (ev.location) {
    const parts = ev.location.split(' / ')
    if (parts.length === 2) [location, venue] = [parts[0]!.trim(), parts[1]!.trim()]
    else location = ev.location
  }
  // "vs" is a home game or a neutral-site one: it is called home only when the location says Pensacola.
  if (homeAway === 'home' && location && !/pensacola/i.test(location)) homeAway = 'neutral'

  let result: FeedGame['result'] = null
  let streamUrl: string | null = null
  let ticketsUrl: string | null = null
  const extraLines: string[] = []
  const lines = ev.description.split('\n').map((l) => l.trim()).filter(Boolean)
  for (const line of lines.slice(1)) {
    const r = /^([WLT])\s+(\d+)\s*-\s*(\d+)$/.exec(line)
    const s = /^Streaming Video:\s*(.+)$/i.exec(line)
    const t = /^Tickets:\s*(\S+)/i.exec(line)
    if (r) result = { tag: r[1] as 'W' | 'L' | 'T', uwfScore: Number(r[2]), opponentScore: Number(r[3]) }
    // The site often links an ESPN *search* for the team (with spaces in it) rather than the game: that is not a stream, so it is dropped.
    else if (s) streamUrl = /\s|\/search\//.test(s[1]!.trim()) ? null : httpsUrlOrNull(s[1]!.trim())
    else if (t) ticketsUrl = httpsUrlOrNull(t[1]!)
    else extraLines.push(line)
  }
  if (result) {
    const { tag, uwfScore: a, opponentScore: b } = result
    const agrees = tag === 'W' ? a > b : tag === 'L' ? a < b : a === b
    if (!agrees) {
      problems.push(`The result line says ${tag} ${a}-${b}, which does not fit its own tag.`)
      result = null
    }
  }
  const place = extraLines.map((l) => /(\d+)(?:st|nd|rd|th)\s+of\s+(\d+)/i.exec(l)).find(Boolean)

  return {
    athleticsGameId: idM?.[1] ?? '',
    sportId: sportM ? Number(sportM[1]) : null,
    // An all-day date is held at noon UTC so it is the same calendar day in Central time. The feed's all-day end is the day after the last day.
    startsAt: ev.allDay ? `${ev.start}T12:00:00.000Z` : ev.start,
    endsAt: ev.end ? (ev.allDay ? lastDay(ev.end, ev.start) : ev.end) : null,
    allDay: ev.allDay,
    opponent,
    homeAway,
    note,
    location,
    venue,
    result,
    extraLines,
    placement: place ? Number(place[1]) : null,
    fieldSize: place ? Number(place[2]) : null,
    streamUrl,
    ticketsUrl,
    problems,
  }
}
