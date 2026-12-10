import { describe, expect, it } from 'vitest'

import { readerChange } from './distribution'

describe('what counts as a change a reader sees', () => {
  const previous = { title: 'A', dek: 'B', content: { root: { children: [] } }, contributors: [3], featuredAudio: 7, noPlacements: false }

  it('a new story always does', () => {
    expect(readerChange({ title: 'A' }, undefined)).toBe(true)
  })
  it('a headline, dek, body, byline or audio change does', () => {
    expect(readerChange({ ...previous, title: 'A2' }, previous)).toBe(true)
    expect(readerChange({ ...previous, contributors: [3, 4] }, previous)).toBe(true)
    expect(readerChange({ ...previous, featuredAudio: 8 }, previous)).toBe(true)
  })
  it('a sponsor setting or a populated relation that is the same record does not', () => {
    expect(readerChange({ ...previous, noPlacements: true }, previous)).toBe(false)
    expect(readerChange({ ...previous, contributors: [{ id: 3, name: 'X', updatedAt: 'now' }] }, previous)).toBe(false)
    expect(readerChange({ noPlacements: true }, previous)).toBe(false)
  })
})
