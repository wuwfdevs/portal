import { popularOffered } from '@/lib/section-data/specs'
import { validateHref } from '@/lib/section-links'

import { defineSection, sectionFields } from '../fields'

export const LIST_VARIANTS = [
  { label: 'Grid: cards in rows', value: 'grid' },
  { label: 'Rail: one row that scrolls sideways', value: 'rail' },
  { label: 'Numbered: a ranked list', value: 'numbered' },
  { label: 'Lead and list: one large, the rest beside it', value: 'lead' },
  { label: 'Tiles: square pictures with a line or two of words', value: 'tiles' },
  { label: 'Rows: a line of details, then the title, no pictures', value: 'rows' },
] as const

/** "Most popular" is chosen and the source offers it (a choice left behind by a source that does not is hidden and not read). */
const isPopular = (s: { source?: unknown; allShows?: unknown; order?: unknown } | undefined): boolean => s?.order === 'popular' && popularOffered(s)

/**
 * List: stories, episodes, video stories, artists or past RadioLive shows, read from the site (PAGE-BLOCKS.md → Block catalogue). Its source is a query, so it
 * is not Cards. Four layouts over the same entries. It reads published records only, at draw time, cached for five minutes; the page
 * holding it is cached for no longer. A source's own choice (the section, topic or show) is read only when that source is picked. The sources measured
 * per item can be ordered "Most popular" (`lib/popular/rank.ts`) instead of newest first.
 */
export const List = defineSection({
  slug: 'sectionList',
  singular: 'List',
  plural: 'Lists',
  group: 'Collections',
  fields: sectionFields({
    variants: LIST_VARIANTS,
    own: [
      {
        name: 'source',
        type: 'select',
        required: true,
        defaultValue: 'stories',
        options: [
          { label: 'Stories', value: 'stories' },
          { label: 'Episodes of a show', value: 'episodes' },
          { label: 'Every listed show (the podcast directory)', value: 'shows' },
          { label: 'Video stories', value: 'videos' },
          { label: 'Short videos (the clips)', value: 'clips' },
          { label: 'RadioLive artists', value: 'artists' },
          { label: 'RadioLive shows to watch (past shows with a recording, newest first)', value: 'performances' },
        ],
      },
      {
        name: 'scope',
        type: 'select',
        defaultValue: 'latest',
        options: [
          { label: 'The newest of everything', value: 'latest' },
          { label: 'A section', value: 'section' },
          { label: 'A topic', value: 'topic' },
        ],
        admin: { description: 'Stories, and short videos (by their story\'s section). A topic is for stories only.', condition: (_, s) => s?.source === 'stories' || s?.source === 'clips' },
      },
      { name: 'section', type: 'relationship', relationTo: 'sections', admin: { condition: (_, s) => (s?.source === 'stories' || s?.source === 'clips') && s?.scope === 'section' } },
      {
        name: 'series',
        type: 'relationship',
        relationTo: 'series',
        label: 'Series first',
        admin: { description: "Optional. Put this series' short videos first, e.g. during a big story. Leave empty for the newest from every series.", condition: (_, s) => s?.source === 'clips' && s?.scope !== 'section' && !isPopular(s) },
      },
      { name: 'topic', type: 'relationship', relationTo: 'categories', admin: { condition: (_, s) => s?.source === 'stories' && s?.scope === 'topic' } },
      {
        name: 'allShows',
        type: 'checkbox',
        label: 'Episodes from every listed show',
        defaultValue: false,
        admin: { description: 'The newest episodes across all the podcasts, each with its show’s name, instead of one show’s.', condition: (_, s) => s?.source === 'episodes' },
      },
      { name: 'show', type: 'relationship', relationTo: 'productions', admin: { description: 'Empty: the show the page speaks for (a show\'s home page), if it names one.', condition: (_, s) => s?.source === 'episodes' && s?.allShows !== true } },
      {
        name: 'order',
        type: 'select',
        label: 'Order',
        defaultValue: 'newest',
        options: [
          { label: 'Newest first', value: 'newest' },
          { label: 'Most popular', value: 'popular' },
        ],
        admin: {
          description:
            'Most popular: what readers and listeners spent real time with in the last days, recent days counting more, from the site\'s own daily figures (yesterday is the latest day). Only what was published in that time, and only what enough people read; when nothing qualifies the list shows nothing. No numbers are shown.',
          condition: (_, s) => popularOffered(s),
        },
      },
      {
        name: 'popularDays',
        type: 'select',
        label: 'Popular over',
        defaultValue: '3',
        options: [
          { label: 'The last day', value: '1' },
          { label: 'The last 3 days', value: '3' },
          { label: 'The last 7 days', value: '7' },
        ],
        admin: { condition: (_, s) => isPopular(s) },
      },
      {
        name: 'leaveOut',
        type: 'relationship',
        relationTo: 'posts',
        hasMany: true,
        label: 'Never show these',
        admin: {
          description: 'Stories that should not be promoted for being popular (a death, a tragedy). For short videos, a video made from one of these stories is left out.',
          condition: (_, s) => isPopular(s),
        },
      },
      { name: 'count', type: 'number', min: 1, max: 12, defaultValue: 6, admin: { description: 'How many to show, 1 to 12. A list of shows has every listed show.', condition: (_, s) => s?.source !== 'shows' } },
      { name: 'moreLabel', type: 'text', admin: { description: 'Optional link at the top right of the list: "All stories".' } },
      { name: 'moreHref', type: 'text', label: 'More link', validate: validateHref },
    ],
  }),
})
