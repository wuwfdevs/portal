import React from 'react'

import type { FellowshipHubData } from '@/lib/fellowship/load'
import type { FellowshipPolicy } from '@/lib/shared-text'

import { FellowshipExplanation, FellowshipFellow, FellowshipFunding, FellowshipHead, FellowshipWork } from './FellowshipParts'

/**
 * A fellowship's hub page (board 4): what the fellowship is, who funds it, who reports it and everything made through it.
 * Every part reads from the records, so staff change the page by editing the fellowship, its agreements and its stories.
 *
 * Not on this page yet, because the features behind them are not built: following the fellowship, asking it a question and
 * the open questions list (listening), the newsletter signup, "explore by place", and related coverage. They are left out
 * rather than drawn as buttons that do nothing.
 */
/** `explanation` is the Shared text global's "how the fellowship works" (`fellowshipPolicyOf`); with none the section is not drawn. */
export function FellowshipHub({
  data,
  explanation,
  independenceHref,
}: {
  data: FellowshipHubData
  explanation: FellowshipPolicy | null
  independenceHref: string | null
}) {
  const { fellowship, counts } = data
  const total = counts.stories + counts.episodes + counts.videos
  const focusAreas = fellowship.focusAreas ?? []

  return (
    <article className="pb-20">
      <FellowshipHead data={data} />

      <FellowshipFunding data={data} independenceHref={independenceHref} />

      {(fellowship.missionHeadline || fellowship.mission || focusAreas.length > 0) && (
        <section aria-labelledby="mission-heading" className="container mt-14 max-w-[52rem]">
          <h2
            className="text-xs font-bold uppercase tracking-widest text-ink-3"
            id="mission-heading"
          >
            The mission
          </h2>
          {fellowship.missionHeadline && (
            <p className="mt-3 font-serif text-3xl font-bold leading-snug text-ink">
              {fellowship.missionHeadline}
            </p>
          )}
          {fellowship.mission && <p className="mt-4 text-lg text-ink-2">{fellowship.mission}</p>}
          {focusAreas.length > 0 && (
            <ul className="mt-6 grid gap-4 sm:grid-cols-3">
              {focusAreas.map((area, i) => (
                <li className="rounded-sm border border-rule bg-surface-2 p-4" key={area.id ?? i}>
                  <p className="text-base font-bold text-ink">{area.title}</p>
                  {area.blurb && <p className="mt-1 text-sm text-ink-3">{area.blurb}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <FellowshipFellow data={data} />

      <section aria-labelledby="work-heading" className="container mt-14">
        <h2 className="font-serif text-3xl font-bold text-ink" id="work-heading">
          {total > 0 ? `All ${fellowship.title} work` : 'Reporting'}
        </h2>
        <FellowshipWork data={data} />
      </section>

      <FellowshipExplanation explanation={explanation} independenceHref={independenceHref} />
    </article>
  )
}
