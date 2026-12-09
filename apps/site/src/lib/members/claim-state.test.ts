import { describe, expect, it } from 'vitest'

import { claimKind, claimLabel, unclaimedWhere, whereQuery } from './claim-state'

const now = new Date('2026-12-08T18:00:00Z')

describe('claimKind', () => {
  it('reads not sent, waiting, expired and connected', () => {
    expect(claimKind(null, null, now)).toBe('not-sent')
    expect(claimKind({ sentAt: '2026-12-01T00:00:00Z', expiresAt: '2026-12-15T00:00:00Z' }, null, now)).toBe('waiting')
    expect(claimKind({ sentAt: '2026-11-01T00:00:00Z', expiresAt: '2026-11-15T00:00:00Z' }, null, now)).toBe('expired')
    expect(claimKind({ sentAt: '2026-11-01T00:00:00Z', expiresAt: '2026-11-15T00:00:00Z', claimedAt: '2026-11-02T00:00:00Z' }, 7, now)).toBe('connected')
  })

  it('takes the account over the dates: clearing it disconnects', () => {
    expect(claimKind({ sentAt: '2026-11-01T00:00:00Z', expiresAt: '2026-11-15T00:00:00Z', claimedAt: '2026-11-02T00:00:00Z' }, null, now)).toBe('expired')
    expect(claimKind(null, 3, now)).toBe('connected')
  })
})

describe('claimLabel', () => {
  it('says when, in station time', () => {
    expect(claimLabel({ sentAt: '2026-12-01T00:00:00Z', expiresAt: '2026-12-15T12:00:00Z' }, null, now)).toBe('Link sent, works until Dec 15, 2026')
    expect(claimLabel({ sentAt: '2026-11-01T00:00:00Z', expiresAt: '2026-11-15T12:00:00Z' }, null, now)).toBe('Link expired Nov 15, 2026, not used')
    expect(claimLabel(null, null, now)).toBe('Link not sent')
    expect(claimLabel({ claimedAt: '2026-11-02T12:00:00Z' }, 1, now)).toBe('Connected Nov 2, 2026')
  })
})

describe('unclaimedWhere', () => {
  it('asks for sent links with no account, on either side of now', () => {
    expect(unclaimedWhere('waiting', now)).toEqual({ and: [{ 'claim.sentAt': { exists: true } }, { account: { exists: false } }, { 'claim.expiresAt': { greater_than: now.toISOString() } }] })
    expect(unclaimedWhere('expired', now).and).toContainEqual({ 'claim.expiresAt': { less_than_equal: now.toISOString() } })
  })
})

describe('whereQuery', () => {
  it('writes the bracketed form, arrays by index', () => {
    expect(decodeURIComponent(whereQuery({ and: [{ account: { exists: false } }, { 'claim.sentAt': { exists: true } }] }))).toBe('where[and][0][account][exists]=false&where[and][1][claim.sentAt][exists]=true')
  })
})
