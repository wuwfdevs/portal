'use client'

import React, { useEffect, useRef } from 'react'

import { currentPage } from '@/lib/analytics/attention-tab'
import { analytics } from '@/lib/analytics/dispatch'
import type { AttentionKind } from '@/lib/analytics/events'

const SHOWN_RATIO = 0.5

/** The piece of content a panel sits on; `false` for a draft preview, which is never measured. */
export type AcknowledgedContent = { id: string; kind: AttentionKind } | false | null

/**
 * `acknowledgment_shown` for an underwriting panel: once per agreement line, when half the panel is in view in a visible tab. On a story,
 * episode, show or clip `content` names it; anywhere else the page the reader is on (`PageSeen`) is sent instead. The panel's own outer
 * element, so it changes nothing about how the panel looks.
 */
export function AcknowledgmentWatch({ agreementIds, content, children }: { agreementIds: string[]; content: AcknowledgedContent; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const ids = content === false ? '' : agreementIds.join(',')
  const contentId = content ? content.id : null
  const contentKind = content ? content.kind : null

  useEffect(() => {
    const el = ref.current
    if (!el || !ids || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(
      (entries) => {
        if (document.visibilityState !== 'visible' || !entries.some((e) => e.intersectionRatio >= SHOWN_RATIO)) return
        const page = contentId ? null : currentPage()
        for (const agreement_id of ids.split(',')) {
          analytics.track({ name: 'acknowledgment_shown', agreement_id, content_id: contentId, content_kind: contentKind, page_kind: page?.page_kind ?? null, page_id: page?.page_id ?? null })
        }
        observer.disconnect()
      },
      { threshold: [SHOWN_RATIO] },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [ids, contentId, contentKind])

  return <div ref={ref}>{children}</div>
}
