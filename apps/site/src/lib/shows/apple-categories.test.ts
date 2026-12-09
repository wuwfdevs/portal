import { describe, expect, it } from 'vitest'

import { APPLE_CATEGORY_OPTIONS, appleCategoryOf } from './apple-categories'

describe('Apple categories', () => {
  it('reads a stored choice back', () => {
    expect(appleCategoryOf('History')).toEqual({ category: 'History', subcategory: null })
    expect(appleCategoryOf('News › Politics')).toEqual({ category: 'News', subcategory: 'Politics' })
  })
  it('refuses nothing and anything off the list', () => {
    expect(appleCategoryOf(null)).toBeNull()
    expect(appleCategoryOf('')).toBeNull()
    expect(appleCategoryOf('Gardening')).toBeNull()
    expect(appleCategoryOf('News › Gardening')).toBeNull()
  })
  it('offers every choice once, each readable', () => {
    const values = APPLE_CATEGORY_OPTIONS.map((o) => o.value)
    expect(new Set(values).size).toBe(values.length)
    for (const v of values) expect(appleCategoryOf(v)).not.toBeNull()
  })
})
