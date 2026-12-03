'use client'

import React, { useEffect, useRef } from 'react'

import { countsAsClick } from '@/components/Placements/Tracked'
import { currentPage } from '@/lib/analytics/attention-tab'
import { analytics } from '@/lib/analytics/dispatch'
import type { AppealKind, AppealSurface } from '@/lib/analytics/events'

/** Where the appeal sat, read when the event is sent: `PageSeen` has named the page by then (its effect runs on mount; the appeal is seen later). */
function placeOf(surface: AppealSurface, content_id: string | null) {
  const page = surface === 'story' ? null : currentPage()
  return { content_id, page_kind: page?.page_kind ?? null, page_id: page?.page_id ?? null }
}

/** Half the appeal in view counts as shown (the same share as the placement rule, without its one second). */
const SHOWN_RATIO = 0.5

/**
 * The giving events for one appeal: `membership_appeal_shown` once, when half of it is in view in a visible tab, and
 * `membership_appeal_clicked` on a real click on its link (the same rule as a sponsor tile, `countsAsClick`). The appeal's own outer element,
 * so it changes nothing about how it looks and never stops or delays the link. On a story, `contentId` is the story's id, so the Support screen
 * can tell which stories lead to support; on any other surface it is not sent, and the page the reader is on (`PageSeen`, the home page or a
 * page of sections) is sent instead, so the Support screen can show which pages lead to support.
 */
export function AppealWatch({
  kind,
  surface,
  contentId,
  className,
  children,
}: {
  kind: AppealKind
  surface: AppealSurface
  contentId?: string | null
  className?: string
  children: React.ReactNode
}) {
  const ref = useRef<HTMLDivElement>(null)
  const content_id = surface === 'story' ? (contentId ?? null) : null

  useEffect(() => {
    const el = ref.current
    if (!el || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (document.visibilityState !== 'visible' || !entries.some((e) => e.intersectionRatio >= SHOWN_RATIO)) return
        analytics.track({ name: 'membership_appeal_shown', appeal_kind: kind, surface, ...placeOf(surface, content_id) })
        observer.disconnect()
      },
      { threshold: [SHOWN_RATIO] },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [kind, surface, content_id])

  const onClick = (e: React.MouseEvent) => {
    if (!countsAsClick({ type: e.type, button: e.button, trusted: e.nativeEvent.isTrusted, onLink: Boolean((e.target as Element).closest?.('a')) })) return
    analytics.track({ name: 'membership_appeal_clicked', appeal_kind: kind, surface, ...placeOf(surface, content_id) })
  }

  return (
    <div className={className} onAuxClick={onClick} onClick={onClick} ref={ref}>
      {children}
    </div>
  )
}
