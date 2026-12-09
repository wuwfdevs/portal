import React from 'react'

import type { FellowshipHubData } from '@/lib/fellowship/load'
import type { FellowshipPolicy } from '@/lib/shared-text'

import {
  FellowshipExplanation,
  FellowshipFellow,
  FellowshipFunding,
  FellowshipHead,
  FellowshipMission,
  FellowshipWork,
} from './FellowshipParts'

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

  return (
    <article className="pb-20">
      <FellowshipHead data={data} />

      <FellowshipFunding data={data} independenceHref={independenceHref} />

      <FellowshipMission data={data} />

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
