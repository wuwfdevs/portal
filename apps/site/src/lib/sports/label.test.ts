import { describe, expect, it } from 'vitest'

import { gameLabel } from './label'

describe('gameLabel', () => {
  it('names a home game and a road game, in station time', () => {
    expect(gameLabel("Women's Basketball", { opponent: 'Queens', homeAway: 'home', startsAt: '2027-01-09T18:00:00Z' })).toBe("Women's Basketball vs Queens, Jan 9, 2027")
    expect(gameLabel("Women's Basketball", { opponent: 'Stetson', homeAway: 'away', startsAt: '2027-01-15T00:30:00Z' })).toBe("Women's Basketball at Stetson, Jan 14, 2027")
  })

  it('falls back to the event name, then to a plain placeholder', () => {
    expect(gameLabel('Men’s Golf', { opponent: '', eventName: 'Tiger Invitational', startsAt: '2027-03-01T15:00:00Z' })).toBe('Men’s Golf vs Tiger Invitational, Mar 1, 2027')
    expect(gameLabel('Softball', { opponent: ' ', startsAt: 'nonsense' })).toBe('Softball vs opponent to be set, date to be set')
  })
})
