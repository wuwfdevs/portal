// The community calendar's queue: events sent in through the public form that are still drafts. Pure.

import { whereQuery } from '../admin-query'

/**
 * Sent-in drafts: the form always records the sender's email (nothing else does), and a publisher publishes or deletes them.
 * A deleted one is in the trash, which a list or count leaves out.
 */
export const PENDING_EVENTS_WHERE = { and: [{ 'submitter.email': { exists: true } }, { _status: { equals: 'draft' } }] } as const

/** The events list filtered to them. */
export const pendingEventsHref = (adminRoute = '/admin'): string => `${adminRoute}/collections/events?${whereQuery(PENDING_EVENTS_WHERE)}`

/** "1 sent-in event is waiting" / "3 sent-in events are waiting". */
export const pendingLine = (n: number): string => (n === 1 ? '1 sent-in event is waiting' : `${n} sent-in events are waiting`)
