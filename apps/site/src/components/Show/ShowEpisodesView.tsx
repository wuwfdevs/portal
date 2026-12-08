import Link from 'next/link'
import React from 'react'

import { Eyebrow, SectionHeading } from '@/components/Kit'
import { StoryGrid } from '@/components/StoryGrid'
import { ListPagination } from '@/components/StoryList/ListPagination'
import { episodesHref } from '@/lib/shows/episodes-route'
import type { ShowEpisodesPage } from '@/lib/shows/load'

/**
 * Every episode of a show, newest first, a page at a time (`<show>/episodes`). Each card carries its play button. The show's own page (a page
 * of blocks, or the standard show page) links here for "All episodes".
 */
export function ShowEpisodesView({ data }: { data: ShowEpisodesPage }) {
  const { show, episodes, page, totalPages, totalEpisodes } = data
  const showPath = show.path!
  return (
    <div className="pb-20">
      <header className="container flex max-w-[60rem] flex-col gap-3 pt-8 md:pt-12">
        <div>
          <Eyebrow>
            <Link className="hover:underline" href={showPath}>
              {show.title}
            </Link>
          </Eyebrow>
        </div>
        <SectionHeading as="h1" className="tracking-tight md:text-5xl" mark="blue">
          All episodes
        </SectionHeading>
        <p className="font-serif text-xl text-ink-2">
          {totalEpisodes === 1 ? '1 episode' : `${totalEpisodes} episodes`}, newest first{page > 1 ? ` · page ${page} of ${totalPages}` : ''}.
        </p>
      </header>
      <section aria-label="Episodes" className="container mt-10">
        {episodes.length === 0 ? (
          <p className="text-base text-ink-3">
            No episodes have been published yet. <Link className="font-semibold text-wuwf-blue-700 underline" href={showPath}>Back to {show.title}</Link>.
          </p>
        ) : (
          <StoryGrid showSection={false} stories={episodes} variant="editorial" />
        )}
        <ListPagination hrefOf={(n) => episodesHref(showPath, n)} page={page} totalPages={totalPages} />
      </section>
    </div>
  )
}
