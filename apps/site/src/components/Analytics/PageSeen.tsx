'use client'

import { useEffect } from 'react'

import { clearAttentionPage, setAttentionPage } from '@/lib/analytics/attention-tab'
import { analytics } from '@/lib/analytics/dispatch'
import type { PageRef } from '@/lib/analytics/events'

/**
 * The page events for a page that is not a piece of content (the home page, a page of sections, a section's, topic's or person's list, a
 * calendar event, the lists with no record): `page_viewed` when it is shown, and the tab's attention clock is told the page, so its reading is
 * credited to it as `page_attention`, never to a story. Kept apart from `ContentSeen` so no editorial figure counts a page. Draws nothing; a
 * draft preview leaves it out. A page with no usable id (`pageRefOf` returned null) is not measured.
 */
export function PageSeen({ page }: { page: PageRef | null }) {
  const page_kind = page?.page_kind
  const page_id = page?.page_id

  useEffect(() => {
    if (!page_kind || !page_id) return
    const ref = { page_kind, page_id }
    setAttentionPage(ref)
    analytics.track({ name: 'page_viewed', page_kind, page_id })
    return () => clearAttentionPage(ref)
  }, [page_kind, page_id])

  return null
}
