import { describe, expect, it } from 'vitest'

import { formatRecord, outcomeOf, recordOf } from './record'

describe('recordOf', () => {
  it('counts only finished head-to-head games with an outcome', () => {
    const r = recordOf([
      { status: 'final', outcome: 'win', isConference: false },
      { status: 'final', outcome: 'win', isConference: true },
      { status: 'final', outcome: 'loss', isConference: true },
      { status: 'live', outcome: 'win' },
      { status: 'scheduled' },
      { status: 'final', outcome: null },
      { status: 'final', outcome: 'win', kind: 'meet' },
      { status: 'final', outcome: 'tie' },
    ])
    expect(r).toEqual({ wins: 2, losses: 1, ties: 1, confWins: 1, confLosses: 1, confTies: 0 })
  })

  it('an empty schedule is 0-0', () => {
    expect(recordOf([])).toEqual({ wins: 0, losses: 0, ties: 0, confWins: 0, confLosses: 0, confTies: 0 })
  })
})

describe('formatRecord', () => {
  it('writes a tie only when there is one', () => {
    expect(formatRecord(7, 3)).toBe('7-3')
    expect(formatRecord(7, 3, 1)).toBe('7-3-1')
  })
})

describe('outcomeOf', () => {
  it('follows the score and refuses to guess without one', () => {
    expect(outcomeOf(71, 64)).toBe('win')
    expect(outcomeOf(60, 64)).toBe('loss')
    expect(outcomeOf(2, 2)).toBe('tie')
    expect(outcomeOf(null, 64)).toBeNull()
    expect(outcomeOf(71, undefined)).toBeNull()
  })
})
