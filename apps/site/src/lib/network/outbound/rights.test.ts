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

describe('pictures that would gain NPR\'s crops if saved again', async () => {
  const { missingNprCrops } = await import('./crops')
  const pic = (over: Record<string, unknown> = {}) => ({ mimeType: 'image/jpeg', width: 3000, height: 2000, sizes: {}, ...over })

  it('lists the crops an older picture lacks', () => {
    expect(missingNprCrops(pic())).toEqual(['wide', 'squareLarge'])
    expect(missingNprCrops(pic({ sizes: { wide: { filename: 'a-1200x675.jpg' }, squareLarge: { filename: null } } }))).toEqual(['squareLarge'])
    expect(missingNprCrops(pic({ sizes: { wide: { filename: 'a.jpg' }, squareLarge: { filename: 'b.jpg' } } }))).toEqual([])
  })

  it('leaves out a picture too small for a crop, and anything that is not a still picture', () => {
    expect(missingNprCrops(pic({ width: 1000, height: 600 }))).toEqual([])
    expect(missingNprCrops(pic({ width: 1100, height: 600 }))).toEqual(['squareLarge'])
    expect(missingNprCrops(pic({ mimeType: 'image/gif' }))).toEqual([])
    expect(missingNprCrops(pic({ mimeType: 'image/svg+xml' }))).toEqual([])
    expect(missingNprCrops(null)).toEqual([])
  })
})
