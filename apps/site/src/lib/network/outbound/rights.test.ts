import { describe, expect, it } from 'vitest'

import { rightsFromCredit } from './rights'

describe('who may republish a picture, from its credit', () => {
  it('starts WUWF\'s own work at yes', () => {
    expect(rightsFromCredit('Photo: Jane Doe / WUWF', null)).toBe('yes')
    expect(rightsFromCredit('wuwf staff', '')).toBe('yes')
  })
  it('starts a wire or photo agency\'s at no, even when WUWF is named too', () => {
    expect(rightsFromCredit('AP Photo/Gerald Herbert', null)).toBe('no')
    expect(rightsFromCredit('Joe Raedle', 'Getty Images')).toBe('no')
    expect(rightsFromCredit('Reuters', null)).toBe('no')
    expect(rightsFromCredit('Jane Doe / WUWF for The Associated Press', null)).toBe('no')
  })
  it('starts anything else at yes, an unknown or empty credit included, and does not match inside words', () => {
    expect(rightsFromCredit('Courtesy of the City of Pensacola', null)).toBe('yes')
    expect(rightsFromCredit('Apalachicola Times', null)).toBe('yes')
    expect(rightsFromCredit(null, null)).toBe('yes')
  })
})
