import { describe, expect, it } from 'vitest'

import { alertsDue, cleanEmail, digestDue, isToken, newToken, remindersDue, type SignupRow } from './signups'

const row = (o: Partial<SignupRow>): SignupRow => ({ id: 1, kind: 'newsletter', email: 'a@b.org', token: 'a'.repeat(32), confirmedAt: '2026-12-01T00:00:00Z', unsubscribedAt: null, lastSentAt: null, teamId: null, gameId: null, ...o })

describe('cleanEmail', () => {
  it('accepts and lowercases an address', () => expect(cleanEmail('  Fan@Example.ORG ')).toBe('fan@example.org'))
  it('refuses lists, spaces and missing parts', () => {
    for (const v of ['a@b', 'a b@c.org', 'a@b.org, c@d.org', '', null, 5]) expect(cleanEmail(v)).toBeNull()
  })
})

describe('tokens', () => {
  it('makes 32 hex characters', () => expect(isToken(newToken())).toBe(true))
  it('refuses anything else', () => expect(isToken('xyz')).toBe(false))
})

describe('remindersDue', () => {
  const start = new Date('2026-12-19T01:00:00Z')
  const g = () => start
  it('is due within 15 minutes of the start', () => {
    expect(remindersDue([row({ kind: 'reminder', gameId: 4 })], g, new Date('2026-12-19T00:46:00Z'))).toHaveLength(1)
  })
  it('is not due earlier, after it was sent, unconfirmed or unsubscribed', () => {
    const early = new Date('2026-12-19T00:30:00Z')
    expect(remindersDue([row({ kind: 'reminder', gameId: 4 })], g, early)).toHaveLength(0)
    const near = new Date('2026-12-19T00:50:00Z')
    expect(remindersDue([row({ kind: 'reminder', gameId: 4, lastSentAt: '2026-12-19T00:46:00Z' })], g, near)).toHaveLength(0)
    expect(remindersDue([row({ kind: 'reminder', gameId: 4, confirmedAt: null })], g, near)).toHaveLength(0)
    expect(remindersDue([row({ kind: 'reminder', gameId: 4, unsubscribedAt: '2026-12-10T00:00:00Z' })], g, near)).toHaveLength(0)
  })
  it('is not due once the game is well under way', () => {
    expect(remindersDue([row({ kind: 'reminder', gameId: 4 })], g, new Date('2026-12-19T01:30:00Z'))).toHaveLength(0)
  })
})

describe('alertsDue', () => {
  const playsToday = (id: number) => id === 3
  it('is due after 8 a.m. station time on a game day', () => {
    expect(alertsDue([row({ kind: 'alerts', teamId: 3 })], playsToday, new Date('2026-12-18T15:00:00Z'))).toHaveLength(1)
  })
  it('waits for 8 a.m., skips other teams, and sends once a day', () => {
    expect(alertsDue([row({ kind: 'alerts', teamId: 3 })], playsToday, new Date('2026-12-18T12:00:00Z'))).toHaveLength(0)
    expect(alertsDue([row({ kind: 'alerts', teamId: 4 })], playsToday, new Date('2026-12-18T15:00:00Z'))).toHaveLength(0)
    expect(alertsDue([row({ kind: 'alerts', teamId: 3, lastSentAt: '2026-12-18T14:05:00Z' })], playsToday, new Date('2026-12-18T20:00:00Z'))).toHaveLength(0)
  })
})

describe('digestDue', () => {
  it('goes out on Friday after noon', () => {
    expect(digestDue([row({})], new Date('2026-12-18T19:00:00Z'))).toHaveLength(1)
    expect(digestDue([row({})], new Date('2026-12-18T15:00:00Z'))).toHaveLength(0)
    expect(digestDue([row({})], new Date('2026-12-17T19:00:00Z'))).toHaveLength(0)
  })
  it('goes once a Friday', () => {
    expect(digestDue([row({ lastSentAt: '2026-12-18T18:05:00Z' })], new Date('2026-12-18T22:00:00Z'))).toHaveLength(0)
  })
})
