import { describe, expect, it } from 'vitest'

import { cleanFollowed, MAX_FOLLOWED, signInToFollowHref, toggleFollowed } from './follow'

const known = new Set(['womens-basketball', 'football', 'baseball'])

describe('following a team', () => {
  it('keeps only known team slugs, once each', () => {
    expect(cleanFollowed(['football', 'football', 'curling', 7, null, 'baseball'], known)).toEqual(['football', 'baseball'])
    expect(cleanFollowed('football', known)).toEqual([])
    expect(cleanFollowed(null, known)).toEqual([])
  })
  it('follows and unfollows, and ignores a team that does not exist', () => {
    expect(toggleFollowed([], 'football', known)).toEqual(['football'])
    expect(toggleFollowed(['football', 'baseball'], 'football', known)).toEqual(['baseball'])
    expect(toggleFollowed(['football'], 'curling', known)).toEqual(['football'])
  })
  it('never holds more than the limit', () => {
    const many = new Set(Array.from({ length: 40 }, (_, i) => `t${i}`))
    let list: string[] = []
    for (const s of many) list = toggleFollowed(list, s, many)
    expect(list).toHaveLength(MAX_FOLLOWED)
  })
  it('sends a signed-out visitor to sign in and back to the team page', () => {
    expect(signInToFollowHref('womens-basketball')).toBe('/account/sign-in?next=%2Fsports%2Fwomens-basketball')
  })
})
