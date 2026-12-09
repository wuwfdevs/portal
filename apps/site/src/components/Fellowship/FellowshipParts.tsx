import Link from 'next/link'
import React from 'react'

import { Acknowledgment } from '@/components/Acknowledgment'
import { AuthorBox, Chip } from '@/components/Article/Parts'
import { Card } from '@/components/Card'
import { Media } from '@/components/Media'
import { formatLongDate } from '@/lib/format'
import type { FellowshipHubData } from '@/lib/fellowship/load'
import type { FellowshipPolicy } from '@/lib/shared-text'

/**
 * The parts of a fellowship's page that read only the fellowship: its head, its funder lines, its fellow, its work and the explanation of how a fellowship works. The coded hub
 * draws them all; a page in the Fellowship pages set draws the head, the funding and the fellow above its sections, the work through the Record list block and the explanation
 * under them (`lib/page-templates`), so an editor never deletes or duplicates the funder line or the explanation.
 */
export function FellowshipHead({
  data,
}: {
  data: Pick<FellowshipHubData, 'fellowship' | 'heroImage' | 'stats'>
}) {
  const { fellowship, heroImage, stats } = data
  return (
    <header className="container grid gap-8 pt-8 md:grid-cols-[1.1fr_1fr] md:items-center md:pt-12">
      <div className="flex flex-col gap-4">
        {fellowship.eyebrow && (
          <div>
            <Chip tone="teal">{fellowship.eyebrow}</Chip>
          </div>
        )}
        <h1 className="font-serif text-4xl font-bold leading-tight tracking-tight text-ink md:text-6xl">
          {fellowship.title}
        </h1>
        {fellowship.summary && (
          <p className="max-w-[40rem] font-serif text-xl text-ink-2">{fellowship.summary}</p>
        )}
        {stats && <p className="text-sm font-semibold text-ink-3">{stats}</p>}
      </div>
      {heroImage && (
        <div className="overflow-hidden rounded-sm bg-surface-3">
          <Media imgClassName="w-full object-cover" priority resource={heroImage} />
        </div>
      )}
    </header>
  )
}

/** The fellowship's running funder lines ("Support for this reporting"). Draws nothing with none. */
export function FellowshipFunding({
  data,
  independenceHref,
}: {
  data: Pick<FellowshipHubData, 'acknowledgments'>
  independenceHref: string | null
}) {
  const { acknowledgments } = data
  return (
    <>
      {acknowledgments.length > 0 && (
        <section aria-label="Funding" className="container mt-10 max-w-[52rem]">
          <Acknowledgment independenceHref={independenceHref} lines={acknowledgments} />
        </section>
      )}
    </>
  )
}

/** What the fellowship sets out to do: its mission headline, the mission and its focus areas. Draws nothing with none of them. */
export function FellowshipMission({ data }: { data: Pick<FellowshipHubData, 'fellowship'> }) {
  const { fellowship } = data
  const focusAreas = fellowship.focusAreas ?? []
  return (
    <>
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
    </>
  )
}

/** The fellow, with their photo and bio. Draws nothing without one. */
export function FellowshipFellow({ data }: { data: Pick<FellowshipHubData, 'fellow'> }) {
  const { fellow } = data
  return (
    <>
      {fellow && (
        <section aria-labelledby="fellow-heading" className="container mt-14 max-w-[52rem]">
          <h2
            className="mb-4 text-xs font-bold uppercase tracking-widest text-ink-3"
            id="fellow-heading"
          >
            The fellow
          </h2>
          <AuthorBox contributor={fellow} />
        </section>
      )}
    </>
  )
}

/** Everything made through the fellowship, newest first: the newest large, the rest in a grid, and how many there are in all. Says so plainly when there is nothing yet. */
export function FellowshipWork({ data }: { data: Pick<FellowshipHubData, 'stories' | 'counts'> }) {
  const { stories, counts } = data
  const [latest, ...rest] = stories
  const total = counts.stories + counts.episodes + counts.videos
  return (
    <>
      {latest ? (
        <div className="mt-6 flex flex-col gap-8">
          <div className="max-w-[52rem]">
            <p className="mb-2 text-xs font-bold uppercase tracking-widest text-wuwf-blue-700">
              Latest{latest.publishedAt ? ` · ${formatLongDate(latest.publishedAt)}` : ''}
            </p>
            <Card className="md:flex-row" doc={latest} showCategories variant="editorial" />
          </div>
          {rest.length > 0 && (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {rest.map((story) => (
                <li key={story.id}>
                  <Card className="h-full" doc={story} showCategories variant="editorial" />
                </li>
              ))}
            </ul>
          )}
          {total > stories.length && (
            <p className="text-sm text-ink-3">
              Showing the {stories.length} most recent of {total}.
            </p>
          )}
        </div>
      ) : (
        <p className="mt-4 text-base text-ink-3">
          Nothing has been published through this fellowship yet.
        </p>
      )}
    </>
  )
}

/** The Shared text global's "how the fellowship works" (`fellowshipPolicyOf`); with none it draws nothing. */
export function FellowshipExplanation({
  explanation,
  independenceHref,
}: {
  explanation: FellowshipPolicy | null
  independenceHref: string | null
}) {
  return (
    <>
      {explanation && (
        <section
          aria-labelledby="integrity-heading"
          className="container mt-16 max-w-[52rem] border-t border-rule pt-8"
        >
          <h2
            className="text-xs font-bold uppercase tracking-widest text-ink-3"
            id="integrity-heading"
          >
            {explanation.title}
          </h2>
          <dl className="mt-4 grid gap-6 sm:grid-cols-3">
            {explanation.items.map((item) => (
              <div key={item.term}>
                <dt className="text-base font-bold text-ink">{item.term}</dt>
                <dd className="mt-1 text-sm text-ink-2">{item.text}</dd>
              </div>
            ))}
          </dl>
          {independenceHref && (
            <p className="mt-6 text-sm">
              <Link className="font-semibold text-wuwf-blue-700 underline" href={independenceHref}>
                {explanation.linkLabel}
              </Link>
            </p>
          )}
        </section>
      )}
    </>
  )
}
