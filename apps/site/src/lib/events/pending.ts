// The community calendar's review queue: events sent in through the public form and not yet decided. Pure.

import { whereQuery } from '../admin-query'

/** Events waiting for a reviewer (`review.status` is set to pending by the public form; publishing clears it). */
export const PENDING_EVENTS_WHERE = { 'review.status': { equals: 'pending' } } as const

/** The events list filtered to them. */
export const pendingEventsHref = (adminRoute = '/admin'): string => `${adminRoute}/collections/events?${whereQuery(PENDING_EVENTS_WHERE)}`

/** "1 event is waiting for review" / "3 events are waiting for review". */
export const pendingLine = (n: number): string => (n === 1 ? '1 event is waiting for review' : `${n} events are waiting for review`)
