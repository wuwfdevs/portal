import Link from 'next/link'
import React from 'react'

import { Acknowledgment } from '@/components/Acknowledgment'
import { AuthorBox } from '@/components/Article/Parts'
import RichText from '@/components/RichText'
import { AudioPlayerBlock } from '@/blocks/AudioPlayer/Component'
import { formatLongDate } from '@/lib/format'
import { audioOf, type ShowData } from '@/lib/shows/load'
import { EpisodeList, ShowHead } from './ShowParts'

/**
 * A show's page (board 10): what it is, who funds it, the newest episode with its player, who hosts it, every episode.
 *
 * Not here yet (their features are not built, or deferred): following the show, leaving a message (listening), the email
 * signup, transcripts, and related reporting.
 */
export function ShowView({
  data,
  independenceHref,
}: {
  data: ShowData
  independenceHref: string | null
}) {
  const { show, hosts, episodes, acknowledgments, others } = data
  const [latest] = episodes
  const latestAudio = latest ? audioOf(latest) : null
  // A syndicated program (Morning Edition) is one WUWF airs: its page is its airtime, a description and a link to its maker.
  // It has no episodes here, no funder and no "more originals".
  const syndicated = show.kind === 'syndicated'

  return (
    <article className="pb-20">
      <ShowHead data={data} />

      {!syndicated && acknowledgments.length > 0 && (
        <section aria-label="Funding" className="container mt-10 max-w-[52rem]">
          <Acknowledgment
            content={{ id: show.id, kind: 'show' }}
            independenceHref={independenceHref}
            lines={acknowledgments}
          />
        </section>
      )}

      {!syndicated && latest && (
        <section aria-labelledby="latest-heading" className="container mt-12 max-w-[52rem]">
          <p
            className="text-xs font-bold uppercase tracking-widest text-wuwf-blue-700"
            id="latest-heading"
          >
            Latest episode{latest.publishedAt ? ` · ${formatLongDate(latest.publishedAt)}` : ''}
          </p>
          <h2 className="mt-2 font-serif text-3xl font-bold leading-snug text-ink">
            {latest.title}
          </h2>
          {latest.meta?.description && (
            <p className="mt-2 text-lg text-ink-2">{latest.meta.description}</p>
          )}
          {latestAudio && (
            <AudioPlayerBlock
              audio={latestAudio}
              id=""
              title={latest.title}
              blockType="audioPlayer"
              className="mt-4"
              href={latest.path}
            />
          )}
          {latest.path && (
            <p className="mt-2 text-base">
              <Link className="font-semibold text-wuwf-blue-700 underline" href={latest.path}>
                Show notes and more
              </Link>
            </p>
          )}
        </section>
      )}

      {show.description && (
        <section aria-labelledby="about-heading" className="container mt-12 max-w-[52rem]">
          <h2
            className="mb-3 text-xs font-bold uppercase tracking-widest text-ink-3"
            id="about-heading"
          >
            {syndicated ? 'About the program' : 'About the show'}
          </h2>
          <RichText data={show.description} enableGutter={false} />
        </section>
      )}

      {syndicated && show.programUrl && (
        <p className="container mt-8 max-w-[52rem] text-base">
          <a
            className="inline-flex min-h-11 items-center font-semibold text-wuwf-blue-700 underline"
            href={show.programUrl}
            rel="noopener"
            target="_blank"
          >
            More about {show.title}
          </a>
        </p>
      )}

      {hosts.length > 0 && (
        <section aria-labelledby="hosts-heading" className="container mt-12 max-w-[52rem]">
          <h2
            className="mb-4 text-xs font-bold uppercase tracking-widest text-ink-3"
            id="hosts-heading"
          >
            {hosts.length === 1 ? 'Your host' : 'Your hosts'}
          </h2>
          <div className="flex flex-col gap-6">
            {hosts.map((h) => (
              <AuthorBox contributor={h} key={h.id} />
            ))}
          </div>
        </section>
      )}

      {!syndicated && (
        <section aria-labelledby="episodes-heading" className="container mt-14 max-w-[52rem]">
          <h2 className="font-serif text-3xl font-bold text-ink" id="episodes-heading">
            All episodes
          </h2>
          <EpisodeList data={data} />
        </section>
      )}

      {!syndicated && others.length > 0 && (
        <section aria-labelledby="more-heading" className="container mt-14 max-w-[52rem]">
          <h2
            className="mb-3 text-xs font-bold uppercase tracking-widest text-ink-3"
            id="more-heading"
          >
            More WUWF originals
          </h2>
          <ul className="flex flex-wrap gap-3">
            {others.map((o) => (
              <li key={o.id}>
                <Link
                  className="inline-flex min-h-11 items-center rounded-sm border border-rule-strong px-4 text-base font-semibold text-wuwf-blue-700 hover:bg-surface-2 hover:no-underline"
                  href={o.path!}
                >
                  {o.title}
                </Link>
              </li>
            ))}
            <li>
              <Link
                className="inline-flex min-h-11 items-center px-2 text-base font-semibold text-wuwf-blue-700 underline"
                href="/podcasts"
              >
                All shows
              </Link>
            </li>
          </ul>
        </section>
      )}
    </article>
  )
}
