import Link from 'next/link'
import React from 'react'

import { Chip } from '@/components/Article/Parts'
import { Media } from '@/components/Media'
import { formatDuration, formatLongDate } from '@/lib/format'
import { episodesHref } from '@/lib/shows/episodes-route'
import { audioOf, type ShowData } from '@/lib/shows/load'
import { episodeLabel } from '@/lib/shows/seasons'

/**
 * The parts of a show's page that read only the show: its head (what it is, who hosts it, its picture) and its list of episodes. The coded show page draws both; a page in the
 * Show pages set draws the head above its sections and the list through the Record list block (`lib/page-templates`), so an editor never deletes or duplicates either.
 */
export function ShowHead({ data }: { data: Pick<ShowData, 'show' | 'heroImage' | 'line'> }) {
  const { show, heroImage, line } = data
  return (
    <header className="container grid gap-8 pt-8 md:grid-cols-[1.2fr_1fr] md:items-center md:pt-12">
      <div className="flex flex-col gap-4">
        {show.tagline && (
          <div>
            <Chip tone="teal">{show.tagline}</Chip>
          </div>
        )}
        <h1 className="font-serif text-4xl font-bold leading-tight tracking-tight text-ink md:text-6xl">
          {show.title}
        </h1>
        {show.summary && (
          <p className="max-w-[40rem] font-serif text-xl text-ink-2">{show.summary}</p>
        )}
        {line && <p className="text-sm font-semibold text-ink-3">{line}</p>}
      </div>
      {heroImage && (
        <div className="overflow-hidden rounded-sm bg-surface-3 md:max-w-sm md:justify-self-end">
          <Media imgClassName="w-full object-cover" priority resource={heroImage} />
        </div>
      )}
    </header>
  )
}

/** Every episode the page holds, newest first, with a link to the full list when there are more. Says so plainly when there are none. */
export function EpisodeList({
  data,
}: {
  data: Pick<ShowData, 'show' | 'episodes' | 'totalEpisodes'>
}) {
  const { show, episodes, totalEpisodes } = data
  return (
    <>
      {episodes.length === 0 ? (
        <p className="mt-4 text-base text-ink-3">No episodes have been published yet.</p>
      ) : (
        <ol className="mt-4 flex flex-col divide-y divide-rule">
          {episodes.map((e) => {
            const length = formatDuration(audioOf(e)?.durationSeconds)
            return (
              <li className="relative flex flex-col gap-1 py-4" key={e.id}>
                <p className="text-sm text-ink-3">
                  {[
                    episodeLabel(e.episodeNumber, e.episodeType),
                    e.publishedAt ? formatLongDate(e.publishedAt) : null,
                    length || null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                <h3 className="font-serif text-xl font-bold leading-snug">
                  {e.path ? (
                    <Link
                      className="text-ink after:absolute after:inset-0 hover:text-wuwf-blue-700 hover:no-underline"
                      href={e.path}
                    >
                      {e.title}
                    </Link>
                  ) : (
                    e.title
                  )}
                </h3>
                {e.meta?.description && (
                  <p className="text-base text-ink-2">{e.meta.description}</p>
                )}
              </li>
            )
          })}
        </ol>
      )}
      {totalEpisodes > episodes.length && show.path && (
        <p className="mt-4 text-base text-ink-3">
          Showing the {episodes.length} newest of {totalEpisodes} episodes.{' '}
          <Link
            className="font-semibold text-wuwf-blue-700 underline"
            href={episodesHref(show.path)}
          >
            See all {totalEpisodes}
          </Link>
        </p>
      )}
    </>
  )
}
