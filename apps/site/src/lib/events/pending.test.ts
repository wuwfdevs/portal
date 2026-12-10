import { describe, expect, it } from 'vitest'

import { pendingEventsHref, pendingLine } from './pending'

describe('the calendar queue', () => {
  it('links to the events list filtered to drafts sent in through the form', () => {
    expect(pendingEventsHref()).toBe(
      '/admin/collections/events?where%5Band%5D%5B0%5D%5Bsubmitter.email%5D%5Bexists%5D=true&where%5Band%5D%5B1%5D%5B_status%5D%5Bequals%5D=draft',
    )
  })
  it('says how many are waiting', () => {
    expect(pendingLine(1)).toBe('1 sent-in event is waiting')
    expect(pendingLine(3)).toBe('3 sent-in events are waiting')
  })
})
