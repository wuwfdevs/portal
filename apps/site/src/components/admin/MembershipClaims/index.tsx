import type { BeforeListTableServerProps } from 'payload'
import React from 'react'

import { unclaimedWhere, whereQuery } from '@/lib/members/claim-state'

/**
 * Above the Members' listening list: how many claim links were sent and not used, still working and past their date, each a link to
 * the list filtered to them. Only staff with `membership.manage` reach this list (the collection's own access), and the counts go
 * through the same access (`overrideAccess: false`). Nothing is shown when every sent link has been used.
 */
export async function MembershipClaims({ payload, user }: BeforeListTableServerProps) {
  const now = new Date()
  const count = async (kind: 'waiting' | 'expired'): Promise<number> => {
    try {
      return (await payload.count({ collection: 'memberships', overrideAccess: false, user, where: unclaimedWhere(kind, now) as never })).totalDocs
    } catch {
      return 0
    }
  }
  const [waiting, expired] = await Promise.all([count('waiting'), count('expired')])
  if (waiting === 0 && expired === 0) return null
  const href = (kind: 'waiting' | 'expired') => `/admin/collections/memberships?${whereQuery(unclaimedWhere(kind, now))}`
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'calc(var(--base) * 0.75)', marginBottom: 'var(--base)', color: 'var(--theme-elevation-800)' }}>
      <strong>Claim links not used:</strong>
      {waiting > 0 && (
        <a href={href('waiting')}>
          {waiting} still working
        </a>
      )}
      {expired > 0 && (
        <a href={href('expired')}>
          {expired} expired (send a new one from the membership)
        </a>
      )}
    </div>
  )
}
