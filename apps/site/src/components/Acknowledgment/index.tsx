import Link from 'next/link'
import React from 'react'

import { AcknowledgmentWatch, type AcknowledgedContent } from '@/components/Analytics/AcknowledgmentWatch'
import type { AttentionKind } from '@/lib/analytics/events'
import type { AcknowledgmentLine } from '@/lib/underwriting/resolve'

const watched = (c: { id: string | number; kind: AttentionKind } | false | null): AcknowledgedContent => (c ? { id: String(c.id), kind: c.kind } : c)

/**
 * The funder's acknowledgment on a story. It is rendered from the agreement record by the resolver, so the
 * wording here is never typed into a story. Deliberately plain: sans type on a neutral panel, labelled, linked to
 * the independence policy, and never in a sponsor's brand colours, so it reads as disclosure and not advertising.
 * Renders nothing when no agreement applies.
 */
export const Acknowledgment: React.FC<{
  lines: AcknowledgmentLine[]
  /** The hub of the highest-ranked collection that brought an agreement. */
  hubHref?: string | null
  /** The editorial independence policy page, when one is set in Site settings. */
  independenceHref?: string | null
  /** What the support is for. A music or entertainment program is not "reporting", and the panel should not say it is. */
  subject?: 'reporting' | 'program'
  /** The heading's id. A page that shows more than one panel (the home page) gives each its own. */
  headingId?: string
  /** The story, episode, show or clip the panel is on, for `acknowledgment_shown`; leave it out on any other page (the page is sent instead),
   * and pass `false` in a draft preview, which is not measured. */
  content?: { id: string | number; kind: AttentionKind } | false | null
}> = ({ lines, hubHref, independenceHref, subject = 'reporting', headingId = 'support-heading', content = null }) => {
  if (lines.length === 0) return null

  return (
    <AcknowledgmentWatch agreementIds={lines.map((l) => String(l.agreementId))} content={watched(content)}>
    <aside aria-labelledby={headingId} className="rounded-sm border border-rule bg-surface-2 p-4">
      <h2 className="text-xs font-bold uppercase tracking-widest text-ink-3" id={headingId}>
        {subject === 'program' ? 'Support for this program' : 'Support for this reporting'}
      </h2>
      <div className="mt-2 flex flex-col gap-2">
        {lines.map((line) => (
          <p className="text-base text-ink" key={line.agreementId}>
            {line.text}
          </p>
        ))}
      </div>
      <p className="mt-3 text-sm text-ink-3">
        {subject === 'program' ? 'Supporters do not choose, review or approve what WUWF airs.' : 'Supporters do not choose, review or approve what WUWF reports.'}
        {(hubHref || independenceHref) && ' '}
        {hubHref && (
          <Link className="font-semibold text-wuwf-blue-700 underline" href={hubHref}>
            About the fellowship
          </Link>
        )}
        {hubHref && independenceHref && ' · '}
        {independenceHref && (
          <Link className="font-semibold text-wuwf-blue-700 underline" href={independenceHref}>
            Our editorial independence policy
          </Link>
        )}
      </p>
    </aside>
    </AcknowledgmentWatch>
  )
}
