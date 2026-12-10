import { describe, expect, it } from 'vitest'

import { hasLegacy } from './legacy'

describe('hasLegacy', () => {
  it('is true only when the migration left something', () => {
    expect(hasLegacy(undefined)).toBe(false)
    expect(hasLegacy({})).toBe(false)
    expect(hasLegacy({ legacy: null })).toBe(false)
    expect(hasLegacy({ legacy: { legacyPath: '', groveId: null, needsAttention: false } })).toBe(false)
    expect(hasLegacy({ legacy: { groveId: 'abc' } })).toBe(true)
    expect(hasLegacy({ legacy: { needsAttention: true } })).toBe(true)
  })
})
