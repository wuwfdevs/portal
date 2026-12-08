import { describe, expect, it } from 'vitest'

import { pendingEventsHref, pendingLine } from './pending'

describe('the calendar review queue', () => {
  it('links to the events list filtered to pending review', () => {
    expect(pendingEventsHref()).toBe('/admin/collections/events?where%5Breview.status%5D%5Bequals%5D=pending')
  })
  it('says how many are waiting', () => {
    expect(pendingLine(1)).toBe('1 event is waiting for review')
    expect(pendingLine(3)).toBe('3 events are waiting for review')
  })
})
