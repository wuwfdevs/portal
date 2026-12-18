import { describe, expect, it } from 'vitest'

import { teamCalendar } from './calendar'
import type { GameView } from './view'

const g = (o: Partial<GameView>): GameView => ({
  id: 7, teamId: 1, teamName: "Men's Basketball", teamSlug: 'mens-basketball', kind: 'contest', opponent: 'Jacksonville', eventName: null, homeAway: 'home',
  startsAt: '2026-12-17T01:00:00.000Z', allDay: false, status: 'scheduled', statusUpdatedAt: null, venue: 'UWF Field House', location: 'Pensacola, Fla.', isConference: false,
  uwfScore: null, opponentScore: null, outcome: null, note: null, periods: [], meetSummary: null, mediaMode: 'none', externalUrl: null, externalLabel: null, audioChannel: null,
  ticketsUrl: null, boxScore: [], boxScoreSource: null, gameDay: { doors: null, parking: null, students: null }, ...o,
})
const now = new Date('2026-12-16T12:00:00.000Z')

describe('teamCalendar', () => {
  it('writes a stable, escaped, CRLF calendar with one event per game', () => {
    const ics = teamCalendar({ teamName: "Men's Basketball", games: [g({}), g({ id: 8, opponent: 'Troy, AL', homeAway: 'away' })], origin: 'https://wuwf.org', now })
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true)
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2)
    expect(ics).toContain('UID:game-7@sports.wuwf')
    expect(ics).toContain('DTSTART:20261217T010000Z')
    expect(ics).toContain('DTEND:20261217T040000Z')
    expect(ics).toContain('SUMMARY:Men\'s Basketball at Troy\\, AL')
    expect(ics).toContain('URL:https://wuwf.org/sports/games/7')
  })
  it('writes an all-day meet as a date and marks a canceled game instead of dropping it', () => {
    const ics = teamCalendar({ teamName: 'Swimming', games: [g({ id: 9, kind: 'meet', eventName: 'Tiger Invitational', opponent: null, allDay: true, startsAt: '2027-01-09T12:00:00.000Z' }), g({ id: 10, status: 'canceled' })], origin: 'https://wuwf.org', now })
    expect(ics).toContain('DTSTART;VALUE=DATE:20270109')
    expect(ics).toContain('DTEND;VALUE=DATE:20270110')
    expect(ics).toContain('STATUS:CANCELLED')
    expect(ics).toContain('(canceled)')
  })
})
