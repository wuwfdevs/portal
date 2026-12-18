import { describe, expect, it } from 'vitest'

import { httpsUrlOrNull, validateHttpsUrl } from './links'
import { seasonOf } from './season'

describe('httpsUrlOrNull', () => {
  it('accepts a plain https address and nothing else', () => {
    expect(httpsUrlOrNull('https://www.espn.com/watch/')).toBe('https://www.espn.com/watch/')
    for (const bad of ['http://espn.com', 'javascript:alert(1)', '//espn.com', 'https://localhost', 'https://a b.com', 'mailto:a@b.co', '', null, 5]) expect(httpsUrlOrNull(bad)).toBeNull()
  })
  it('validates empty as fine and says why otherwise', () => {
    expect(validateHttpsUrl('')).toBe(true)
    expect(validateHttpsUrl(undefined)).toBe(true)
    expect(validateHttpsUrl('ftp://x.org')).toMatch(/https/)
  })
})

describe('seasonOf', () => {
  it('turns the year on August 1, station time', () => {
    expect(seasonOf('2026-09-05T23:00:00Z')).toBe('2026-27')
    expect(seasonOf('2027-01-09T18:00:00Z')).toBe('2026-27')
    expect(seasonOf('2027-07-31T12:00:00Z')).toBe('2026-27')
    expect(seasonOf('2027-08-01T12:00:00Z')).toBe('2027-28')
    expect(seasonOf('2099-08-02T12:00:00Z')).toBe('2099-00')
    expect(seasonOf('nonsense')).toBeNull()
  })
})
