import { describe, expect, it } from 'vitest'

import { STALE_LIVE_MS, RECENT_FINAL_MS, stateOf } from './state'

const start = Date.parse('2026-12-17T19:00:00Z')

describe('stateOf', () => {
  it('a scheduled game is upcoming', () => {
    expect(stateOf({ status: 'scheduled', startsAt: start }, start - 1000)).toEqual({ kind: 'upcoming' })
  })

  it('a live game touched a minute ago is live', () => {
    expect(stateOf({ status: 'live', startsAt: start, statusUpdatedAt: start + 60_000 }, start + 120_000)).toEqual({ kind: 'live' })
  })

  it('never shows LIVE for a game nobody has touched in over the stale window', () => {
    const touched = start + 60_000
    expect(stateOf({ status: 'live', startsAt: start, statusUpdatedAt: touched }, touched + STALE_LIVE_MS + 1)).toEqual({ kind: 'check-back' })
    expect(stateOf({ status: 'live', startsAt: start, statusUpdatedAt: touched }, touched + STALE_LIVE_MS)).toEqual({ kind: 'live' })
  })

  it('a live game with no update time falls back to its start, so it cannot stay live forever', () => {
    expect(stateOf({ status: 'live', startsAt: start }, start + STALE_LIVE_MS + 1)).toEqual({ kind: 'check-back' })
  })

  it('the clock alone never promotes a scheduled game to live', () => {
    expect(stateOf({ status: 'scheduled', startsAt: start }, start + 60_000)).toEqual({ kind: 'upcoming' })
  })

  it('a final game is recent for a day and a half, then plain final', () => {
    const touched = start + 2 * 3600_000
    expect(stateOf({ status: 'final', startsAt: start, statusUpdatedAt: touched }, touched + RECENT_FINAL_MS)).toEqual({ kind: 'final', recent: true })
    expect(stateOf({ status: 'final', startsAt: start, statusUpdatedAt: touched }, touched + RECENT_FINAL_MS + 1)).toEqual({ kind: 'final', recent: false })
  })

  it('passes postponed, canceled and suspended through', () => {
    for (const status of ['postponed', 'canceled', 'suspended'] as const) expect(stateOf({ status, startsAt: start }, start)).toEqual({ kind: status })
  })

  it('reads ISO strings and Dates the same as numbers', () => {
    expect(stateOf({ status: 'live', startsAt: new Date(start).toISOString(), statusUpdatedAt: new Date(start + 1000) }, new Date(start + 2000))).toEqual({ kind: 'live' })
  })
})
