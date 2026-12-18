import { describe, expect, it } from 'vitest'

import { badgeOf, mediaChips, pickFeature, resultLine, stateOfGame, timeLabel, titleOf, versus, type GameView } from './view'

const base: GameView = {
  id: 1, teamId: 1, teamName: "Men's Basketball", teamSlug: 'mens-basketball', kind: 'contest', opponent: 'Jacksonville', eventName: null, homeAway: 'home',
  startsAt: '2026-12-17T01:00:00.000Z', allDay: false, status: 'scheduled', statusUpdatedAt: null, venue: 'UWF Field House', location: 'Pensacola, Fla.', isConference: true,
  uwfScore: null, opponentScore: null, outcome: null, note: null, periods: [], meetSummary: null, mediaMode: 'none', externalUrl: null, externalLabel: null,
  audioChannel: null, ticketsUrl: null, boxScore: [], boxScoreSource: null, gameDay: { doors: null, parking: null, students: null },
}
const g = (o: Partial<GameView>): GameView => ({ ...base, ...o })

describe('words', () => {
  it('says vs. at home, at away and the meet by its name', () => {
    expect(versus(base)).toBe('vs. Jacksonville')
    expect(versus(g({ homeAway: 'away' }))).toBe('at Jacksonville')
    expect(versus(g({ kind: 'meet', eventName: 'Tiger Invitational', opponent: null }))).toBe('Tiger Invitational')
    expect(titleOf(base)).toBe("Men's Basketball vs. Jacksonville")
  })
  it('shows the time in Central, and "All day" for an all-day event', () => {
    expect(timeLabel(base)).toBe('7:00 PM')
    expect(timeLabel(g({ allDay: true }))).toBe('All day')
  })
  it('puts West Florida first in a result and never invents one', () => {
    expect(resultLine(g({ status: 'final', outcome: 'win', uwfScore: 87, opponentScore: 69 }))).toBe('W 87–69')
    expect(resultLine(g({ status: 'final', outcome: 'loss', uwfScore: 60, opponentScore: 62 }))).toBe('L 60–62')
    expect(resultLine(g({ status: 'final' }))).toBeNull()
    expect(resultLine(g({ status: 'scheduled', uwfScore: 1, opponentScore: 0 }))).toBeNull()
    expect(resultLine(g({ kind: 'meet', status: 'final', meetSummary: '1st of 14 Teams' }))).toBe('1st of 14 Teams')
  })
  it('names who carries the video', () => {
    expect(mediaChips(g({ mediaMode: 'external', externalLabel: 'ESPN+' }))).toEqual(['Video on ESPN+'])
    expect(mediaChips(g({ mediaMode: 'wuwf-video', audioChannel: 'Sports' }))).toEqual(['Video on WUWF', 'Audio on WUWF'])
    expect(mediaChips(g({ mediaMode: 'none' }))).toEqual([])
  })
})

describe('pickFeature', () => {
  const now = new Date('2026-12-17T00:30:00.000Z')
  it('features a live game over everything else', () => {
    const live = g({ id: 2, status: 'live', statusUpdatedAt: '2026-12-17T00:25:00.000Z', startsAt: '2026-12-17T00:00:00.000Z' })
    expect(stateOfGame(live, now).kind).toBe('live')
    expect(badgeOf(stateOfGame(live, now)).label).toBe('Live')
    expect(pickFeature([base, live], now).featured?.id).toBe(2)
  })
  it('features tonight\'s game before it starts, and nothing on a quiet day', () => {
    expect(pickFeature([base], now).featured?.id).toBe(1)
    expect(pickFeature([g({ startsAt: '2027-01-20T01:00:00.000Z' })], now).featured).toBeNull()
  })
  it('lists finished games newest first', () => {
    const a = g({ id: 3, status: 'final', startsAt: '2026-12-01T01:00:00.000Z', outcome: 'win', uwfScore: 2, opponentScore: 1 })
    const b = g({ id: 4, status: 'final', startsAt: '2026-12-10T01:00:00.000Z', outcome: 'win', uwfScore: 3, opponentScore: 1 })
    expect(pickFeature([a, b], now).recent.map((x) => x.id)).toEqual([4, 3])
  })
})
