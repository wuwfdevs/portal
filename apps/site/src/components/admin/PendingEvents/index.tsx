import type { BeforeListTableServerProps } from 'payload'
import React from 'react'

import { userCan } from '@/access/permissions'
import { PENDING_EVENTS_WHERE, pendingEventsHref, pendingLine } from '@/lib/events/pending'

/**
 * Above the events list: how many events sent in through the public form are waiting for review, as a link to the list filtered to them.
 * Only for staff who review (`content.write`, who can read the review fields); counted through access control. Nothing when none wait.
 */
export async function PendingEvents({ payload, user }: BeforeListTableServerProps) {
  if (!userCan(user as Parameters<typeof userCan>[0], 'content.write')) return null
  const pending = await payload
    .count({ collection: 'events', overrideAccess: false, user, where: PENDING_EVENTS_WHERE as never })
    .then((r) => r.totalDocs)
    .catch(() => 0)
  if (pending === 0) return null
  return (
    <div style={{ marginBottom: 'var(--base)', color: 'var(--theme-elevation-800)' }}>
      <a href={pendingEventsHref(payload.config.routes.admin)}>
        <strong>{pendingLine(pending)}</strong>
      </a>
    </div>
  )
}
