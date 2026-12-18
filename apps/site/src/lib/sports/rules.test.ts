import { describe, expect, it } from 'vitest'

import { outcomeIsStale, prepareGame, progressChanged } from './rules'

const bball = { name: "Women's Basketball", kind: 'contest' as const }
const golf = { name: "Men's Golf", kind: 'meet' as const }

describe('prepareGame', () => {
  it('fills the label, the season and, for a final, the outcome the score implies', () => {
    const p = prepareGame(bball, { startsAt: '2027-01-09T18:00:00Z', opponent: 'Queens', homeAway: 'home', status: 'final', result: { uwfScore: 71, opponentScore: 64 } })
    expect(p.problems).toEqual([])
    expect(p.label).toBe("Women's Basketball vs Queens, Jan 9, 2027")
    expect(p.seasonLabel).toBe('2026-27')
    expect(p.outcome).toBe('win')
  })

  it('keeps a desk outcome over the score (a forfeit)', () => {
    expect(prepareGame(bball, { startsAt: '2027-01-09T18:00:00Z', opponent: 'Queens', status: 'final', result: { uwfScore: 0, opponentScore: 0, outcome: 'win' } }).outcome).toBe('win')
  })

  it('refuses a final game with no score, a game with no start, and an end before the start', () => {
    const paths = prepareGame(bball, { opponent: 'Queens', status: 'final', startsAt: null, endsAt: null }).problems.map((p) => p.path)
    expect(paths).toEqual(['startsAt', 'result.uwfScore'])
    expect(prepareGame(bball, { startsAt: '2027-01-09T18:00:00Z', endsAt: '2027-01-09T16:00:00Z', opponent: 'Queens' }).problems.map((p) => p.path)).toEqual(['endsAt'])
    expect(prepareGame(bball, { startsAt: '2027-01-09T18:00:00Z', opponent: 'Queens', status: 'final', result: { uwfScore: 71.5, opponentScore: 64 } }).problems).toHaveLength(1)
  })

  it('does not call a game in progress a win or a loss', () => {
    expect(prepareGame(bball, { startsAt: '2027-01-09T18:00:00Z', opponent: 'Queens', status: 'live', result: { uwfScore: 30, opponentScore: 20 } }).outcome).toBeNull()
  })

  it('a contest needs an opponent and a meet needs a name, not the other way round', () => {
    expect(prepareGame(bball, { startsAt: '2027-01-09T18:00:00Z' }).problems.map((p) => p.path)).toEqual(['opponent'])
    expect(prepareGame(golf, { startsAt: '2027-03-01T15:00:00Z' }).problems.map((p) => p.path)).toEqual(['eventName'])
    const meet = prepareGame(golf, { startsAt: '2027-03-01T15:00:00Z', eventName: 'Tiger Invitational', status: 'final' })
    expect(meet.problems.map((p) => p.path)).toEqual(['meet.summary'])
    expect(meet.label).toBe("Men's Golf vs Tiger Invitational, Mar 1, 2027")
  })

  it('keeps a season the import supplied', () => {
    expect(prepareGame(bball, { startsAt: '2027-01-09T18:00:00Z', opponent: 'Queens', seasonLabel: '2026-27 (conference)' }).seasonLabel).toBe('2026-27 (conference)')
  })
})

describe('progressChanged', () => {
  it('moves on a new status or score and not on a venue edit', () => {
    const base = { status: 'live' as const, result: { uwfScore: 10, opponentScore: 8 } }
    expect(progressChanged(base, { ...base })).toBe(false)
    expect(progressChanged(base, { ...base, result: { uwfScore: 12, opponentScore: 8 } })).toBe(true)
    expect(progressChanged(base, { ...base, status: 'final' })).toBe(true)
    expect(progressChanged(null, base)).toBe(true)
  })
})

describe('a stored outcome after the scores change', () => {
  const g = (uwf: number, opp: number, outcome: 'win' | 'loss' | 'tie' | null) => ({ status: 'final' as const, result: { uwfScore: uwf, opponentScore: opp, outcome } })
  it('is stale when the scores changed and the outcome did not', () => {
    expect(outcomeIsStale(g(70, 60, 'win'), g(50, 60, 'win'))).toBe(true)
  })
  it('stands when the desk changed it too (a forfeit), or the scores did not change', () => {
    expect(outcomeIsStale(g(70, 60, 'win'), g(50, 60, 'loss'))).toBe(false)
    expect(outcomeIsStale(g(70, 60, 'win'), g(70, 60, 'win'))).toBe(false)
    expect(outcomeIsStale(null, g(70, 60, null))).toBe(false)
  })
})
