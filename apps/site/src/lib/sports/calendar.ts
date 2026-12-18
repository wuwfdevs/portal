/**
 * A team's schedule as an iCalendar file (RFC 5545) for "Add to my calendar". Pure: no Payload, no clock (callers pass `now`). Each game is one VEVENT with a stable UID (the game's id), so
 * subscribing to the file updates a changed time instead of duplicating the game. Only what the public pages show is written: the game, when, where, and the way to the game center.
 * Games with no start time (meets and tournaments listed by the day) are all-day events; a postponed or canceled game is marked, not dropped, so a calendar that had it is told.
 */
import { foldLine, icsText } from '@/lib/events/ics'

import { placeOf, titleOf, type GameView } from './view'

const stamp = (d: Date): string => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const dateOnly = (iso: string): string => iso.slice(0, 10).replace(/-/g, '')
const addDay = (yyyymmdd: string): string => {
  const d = new Date(Date.UTC(+yyyymmdd.slice(0, 4), +yyyymmdd.slice(4, 6) - 1, +yyyymmdd.slice(6, 8) + 1))
  return d.toISOString().slice(0, 10).replace(/-/g, '')
}

/** How long a game is assumed to last when the athletics site gives no end time. */
export const DEFAULT_GAME_HOURS = 3

export function teamCalendar(opts: { teamName: string; games: readonly GameView[]; origin: string; now: Date }): string {
  const { teamName, games, origin, now } = opts
  const lines: string[] = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WUWF Public Media//WUWF Sports//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsText(`UWF ${teamName}`)}`]
  for (const g of games) {
    const start = new Date(g.startsAt)
    if (Number.isNaN(start.getTime())) continue
    const status = g.status === 'canceled' ? 'CANCELLED' : g.status === 'postponed' || g.status === 'suspended' ? 'TENTATIVE' : 'CONFIRMED'
    const summary = `${titleOf(g)}${g.status === 'postponed' ? ' (postponed)' : g.status === 'canceled' ? ' (canceled)' : ''}`
    lines.push('BEGIN:VEVENT', `UID:game-${g.id}@sports.wuwf`, `DTSTAMP:${stamp(now)}`)
    if (g.allDay) {
      const d = dateOnly(g.startsAt)
      lines.push(`DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${addDay(d)}`)
    } else {
      lines.push(`DTSTART:${stamp(start)}`, `DTEND:${stamp(new Date(start.getTime() + DEFAULT_GAME_HOURS * 3600_000))}`)
    }
    lines.push(`SUMMARY:${icsText(summary)}`, `STATUS:${status}`, `URL:${origin}/sports/games/${g.id}`)
    const where = placeOf(g)
    if (where) lines.push(`LOCATION:${icsText(where)}`)
    lines.push('END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}
