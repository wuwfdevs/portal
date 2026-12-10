import { describe, expect, it } from 'vitest'

import { boxLabel, countLine, showLine } from './boxLabels'

describe('the story sidebar box headers', () => {
  it('says what show or series a story belongs to', () => {
    expect(showLine({})).toBe('Show or series: none')
    expect(showLine({ production: 3, format: 'audio', episodeNumber: 0 })).toBe('Show: episode 0')
    expect(showLine({ production: 3, format: 'audio' })).toBe('Show: episode')
    expect(showLine({ production: 3, format: 'web' })).toBe('Show: Field Note')
    expect(showLine({ series: 9 })).toBe('Series: set')
  })

  it('counts a list', () => {
    expect(countLine('Related stories', undefined)).toBe('Related stories: none')
    expect(countLine('Related stories', [1, 2])).toBe('Related stories: 2')
  })

  it('heads each box with its state', () => {
    expect(boxLabel('share', { 'distribution.share': true })).toBe('Share with public radio: On')
    expect(boxLabel('share', {})).toBe('Share with public radio: Off')
    expect(boxLabel('members', { membersOnly: true })).toBe('Members only: Yes')
    expect(boxLabel('funding', { noPlacements: true })).toBe('Funding & sponsor messages: none on this story')
    expect(boxLabel('source', { source: 'npr' })).toBe('Source & brand: NPR')
    expect(boxLabel('source', {})).toBe('Source & brand: WUWF')
    expect(boxLabel('related', { relatedPosts: [4] })).toBe('Related stories: 1')
  })
})
