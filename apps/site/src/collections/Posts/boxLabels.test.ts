import { describe, expect, it } from 'vitest'

import { boxLabel, showLine } from './boxLabels'

describe('the story sidebar box headers', () => {
  it('says what show or series a story belongs to', () => {
    expect(showLine({})).toBe('Show or series: none')
    expect(showLine({ production: 3, format: 'audio', episodeNumber: 0 })).toBe('Show: episode 0')
    expect(showLine({ production: 3, format: 'audio' })).toBe('Show: episode')
    expect(showLine({ production: 3, format: 'web' })).toBe('Show: Field Note')
    expect(showLine({ series: 9 })).toBe('Series: set')
  })

  it('heads each box with its state', () => {
    expect(boxLabel('share', { 'distribution.share': true })).toBe('Share with public radio: On')
    expect(boxLabel('share', {})).toBe('Share with public radio: Off')
    expect(boxLabel('members', { membersOnly: true })).toBe('Members only: Yes')
    expect(boxLabel('funding', { noPlacements: true })).toBe('Funding & sponsor messages: none on this story')
    expect(boxLabel('source', { source: 'npr' })).toBe('Source & brand: NPR')
    expect(boxLabel('source', {})).toBe('Source & brand: WUWF')
  })
})
