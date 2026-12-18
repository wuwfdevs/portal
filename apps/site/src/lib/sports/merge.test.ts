import { describe, expect, it } from 'vitest'

import type { FeedGame } from './feed'
import { planGame, type StoredGame, type TeamForImport } from './merge'

const team: TeamForImport = { id: 1, name: "Women's Basketball", kind: 'contest', athleticsSportId: 10 }
const meet: TeamForImport = { id: 2, name: 'Swimming', kind: 'meet', athleticsSportId: 14 }

const feed = (o: Partial<FeedGame> = {}): FeedGame => ({
  athleticsGameId: '100', sportId: 10, startsAt: '2027-01-09T18:00:00.000Z', endsAt: null, allDay: false, opponent: 'Queens', homeAway: 'home', note: null,
  location: 'Pensacola, Fla.', venue: null, result: null, extraLines: [], placement: null, fieldSize: null, streamUrl: null, ticketsUrl: null, problems: [], ...o,
})

const stored = (o: Partial<StoredGame> = {}): StoredGame => ({
  id: 7, team: 1, status: 'scheduled', source: 'feed', lockedFields: [], needsReview: false, feedValues: null,
  startsAt: '2027-01-09T18:00:00.000Z', endsAt: null, allDay: false, opponent: 'Queens', eventName: null, homeAway: 'home', location: 'Pensacola, Fla.', venue: null,
  uwfScore: null, opponentScore: null, meetSummary: null, placement: null, fieldSize: null, externalUrl: null, mediaMode: null, ticketsUrl: null, ...o,
})

const lastSeen = { startsAt: '2027-01-09T18:00:00.000Z', opponent: 'Queens', status: 'scheduled', location: 'Pensacola, Fla.', homeAway: 'home', allDay: false }

describe('planning a feed game', () => {
  it('creates a game it has not seen', () => {
    const p = planGame(feed(), team, null)
    expect(p).toMatchObject({ action: 'create', athleticsGameId: '100', teamId: 1 })
  })

  it('skips a game for a sport with no team, and one whose title could not be read', () => {
    expect(planGame(feed({ sportId: 99 }), undefined, null)).toMatchObject({ action: 'skip', reason: expect.stringContaining('sport 99') })
    expect(planGame(feed({ opponent: null }), team, null)).toMatchObject({ action: 'skip' })
  })

  it('leaves an unchanged game alone', () => {
    expect(planGame(feed(), team, stored({ feedValues: lastSeen })).action).toBe('unchanged')
  })

  it('moves a game the feed rescheduled when the desk has not touched the time', () => {
    const p = planGame(feed({ startsAt: '2027-01-10T18:00:00.000Z' }), team, stored({ feedValues: lastSeen }))
    expect(p).toMatchObject({ action: 'update', set: { startsAt: '2027-01-10T18:00:00.000Z' }, review: null })
  })

  it("keeps the desk's correction and flags the game when the feed then changes the same field", () => {
    const p = planGame(feed({ startsAt: '2027-01-10T18:00:00.000Z' }), team, stored({ feedValues: lastSeen, startsAt: '2027-01-09T19:30:00.000Z' }))
    expect(p).toMatchObject({ action: 'update', set: {}, review: expect.stringContaining('startsAt') })
  })

  it("does not flag a desk edit the feed has not contradicted", () => {
    const p = planGame(feed(), team, stored({ feedValues: lastSeen, startsAt: '2027-01-09T19:30:00.000Z' }))
    expect(p.action).toBe('unchanged')
  })

  it('never overwrites a locked group, and does not flag it', () => {
    const p = planGame(feed({ startsAt: '2027-01-10T18:00:00.000Z' }), team, stored({ feedValues: lastSeen, lockedFields: ['startsAt'] }))
    expect(p.action).toBe('unchanged')
  })

  it('finishes a game when the feed has the score', () => {
    const p = planGame(feed({ result: { tag: 'W', uwfScore: 70, opponentScore: 60 } }), team, stored({ feedValues: lastSeen }))
    expect(p).toMatchObject({ action: 'update', set: { status: 'final', uwfScore: 70, opponentScore: 60 } })
  })

  it('does not turn a live game the desk is running back into scheduled', () => {
    const p = planGame(feed(), team, stored({ status: 'live', feedValues: lastSeen }))
    expect(p.action).toBe('unchanged')
  })

  it("does not un-finish a game or drop the desk's score when the feed has none", () => {
    const p = planGame(feed(), team, stored({ status: 'final', uwfScore: 70, opponentScore: 60, feedValues: lastSeen }))
    expect(p.action).toBe('unchanged')
  })

  it('holds a garbled entry for review and changes nothing else', () => {
    const p = planGame(feed({ problems: ['does not fit its own tag'] }), team, stored({ feedValues: lastSeen }))
    expect(p).toMatchObject({ action: 'update', set: {}, review: expect.stringContaining('tag') })
  })

  it('reads a meet: the title is the meet, the placing is the result', () => {
    const f = feed({ sportId: 14, opponent: 'Small College Cup', extraLines: ['1st of 14 Teams'], placement: 1, fieldSize: 14 })
    const p = planGame(f, meet, null)
    expect(p).toMatchObject({ action: 'create', values: { eventName: 'Small College Cup', opponent: null, status: 'final', meetSummary: '1st of 14 Teams', placement: 1, fieldSize: 14 } })
  })

  it('keeps a dual meet\'s score line as the meet\'s result', () => {
    const f = feed({ sportId: 14, opponent: 'Texas Rio Grande Valley', result: { tag: 'W', uwfScore: 204, opponentScore: 89 } })
    expect(planGame(f, meet, null)).toMatchObject({ action: 'create', values: { status: 'final', meetSummary: 'W 204-89', uwfScore: null } })
  })

  it("holds a 'final' back when the desk locked the result before the scores were in", () => {
    const p = planGame(feed({ result: { tag: 'W', uwfScore: 70, opponentScore: 60 } }), team, stored({ feedValues: lastSeen, lockedFields: ['result'] }))
    expect(p).toMatchObject({ action: 'update', set: {}, review: expect.stringContaining('locked') })
  })

  it('treats a field the desk cleared as a desk edit, not as room for the feed', () => {
    const f = feed({ venue: 'New Arena' })
    const p = planGame(f, team, stored({ venue: null, feedValues: { ...lastSeen, venue: 'Old Arena' } }))
    expect(p).toMatchObject({ action: 'update', set: {}, review: expect.stringContaining('venue') })
  })
})
