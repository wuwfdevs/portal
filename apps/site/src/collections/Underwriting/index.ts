import { bodyEditor } from '../../fields/bodyEditor'
import { pathField } from '../../fields/path'
import { redirectOnShowPathChange } from '../../hooks/pathHooks'
import { restrictedBlocksGuard } from '../../hooks/restrictedBlocksGuard'
import { revalidateShow, revalidateShowDelete } from '../../hooks/revalidateShow'
import { showPathBeforeChange } from '../../hooks/showPath'
import { syndicatedRules } from '../../hooks/syndicatedRules'
import { APPLE_CATEGORY_OPTIONS } from '../../lib/shows/apple-categories'
import { SHOW_THEME_OPTIONS } from '../../lib/shows/themes'
import { validateSupportHref } from '../../lib/support-link'
import { fundableCollection } from './fundable'
import { legacyBox } from '../../fields/legacy'

export { Sponsors } from './Sponsors'
export { UnderwritingAgreements } from './UnderwritingAgreements'

export const Fellowships = fundableCollection({
  slug: 'fellowships',
  singular: 'Fellowship',
  plural: 'Fellowships',
  pageSet: 'fellowship',
  description: 'A year of reporting on one subject, usually funded. Its hub page lists everything made through it.',
  // Who and when, right under the name: what the fellowship is at a glance.
  leadFields: [
    {
      type: 'row',
      fields: [
        { name: 'fellow', type: 'relationship', relationTo: 'contributors', admin: { width: '50%' } },
        { name: 'termStartsOn', type: 'date', admin: { width: '25%', date: { pickerAppearance: 'dayOnly' } } },
        { name: 'termEndsOn', type: 'date', admin: { width: '25%', date: { pickerAppearance: 'dayOnly' } } },
      ],
    },
  ],
  extraFields: [
    {
      name: 'eyebrow',
      type: 'text',
      defaultValue: 'A WUWF reporting fellowship',
      admin: { description: 'The small label above the title on the hub page.' },
    },
    {
      name: 'missionHeadline',
      type: 'text',
      admin: { description: 'One sentence that says what the fellowship is for. Shown large above the mission.' },
    },
    { name: 'mission', type: 'textarea', admin: { description: 'A paragraph under the headline.' } },
    {
      name: 'focusAreas',
      type: 'array',
      maxRows: 6,
      labels: { singular: 'Focus area', plural: 'Focus areas' },
      admin: { description: 'The two or three subjects the fellowship covers, shown under the mission.' },
      fields: [
        { name: 'title', type: 'text', required: true },
        { name: 'blurb', type: 'text', admin: { description: 'A few words, e.g. "What it costs to stay".' } },
      ],
    },
  ],
})

export const Series = fundableCollection({
  slug: 'series',
  singular: 'Series',
  plural: 'Series',
  description: 'An editorial series such as "After Isaias". May carry an agreement; many do not.',
})

export const Productions = fundableCollection({
  slug: 'productions',
  singular: 'Show',
  plural: 'Shows',
  pageSet: 'show',
  description: 'An ongoing WUWF production: a show or podcast. Its page lists its episodes; an episode is a story with audio attached to the show. A program WUWF only airs (Morning Edition) is also kept here, marked syndicated: it gets a page with its airtime, and no episodes, funders or directory listing.',
  beforeChange: [showPathBeforeChange, syndicatedRules, restrictedBlocksGuard(['description'])],
  afterChange: [redirectOnShowPathChange, revalidateShow],
  afterDelete: [revalidateShowDelete],
  leadFields: [
    {
      // First, because it decides the rest of the form: a syndicated program has no episodes, feed, theme or underwriting.
      name: 'kind',
      type: 'radio',
      required: true,
      defaultValue: 'original',
      index: true,
      options: [
        { label: 'WUWF original', value: 'original' },
        { label: 'Syndicated program (WUWF airs it; someone else makes it)', value: 'syndicated' },
      ],
      admin: { layout: 'horizontal', description: 'A syndicated program has a page with its airtime and a link to its maker. It has no episodes, cannot carry an underwriting agreement, and is not in the podcast directory.' },
    },
  ],
  tabs: [
    {
      label: 'About',
      fields: [
        { name: 'tagline', type: 'text', admin: { description: 'The line under the name, e.g. "A Coastal Futures podcast · WUWF".' } },
        { name: 'schedule', type: 'text', admin: { description: 'When it airs or how often it comes out, e.g. "Sundays at 7 p.m. on WUWF-HD2" or "New episodes every other Friday".' } },
        { name: 'hosts', type: 'relationship', relationTo: 'contributors', hasMany: true },
        { name: 'description', type: 'richText', editor: bodyEditor, admin: { description: 'About the show. Shown on its page.' } },
        {
          name: 'programUrl',
          type: 'text',
          admin: { condition: (data) => data?.kind === 'syndicated', description: "The program's own page, for example on npr.org. Shown as a link on this page." },
          validate: (value: string | null | undefined) => {
            if (!value) return true
            try {
              const u = new URL(value)
              return u.protocol === 'https:' || u.protocol === 'http:' ? true : 'Use an http:// or https:// address.'
            } catch {
              return 'Use a full address, starting with https://.'
            }
          },
        },
      ],
    },
    {
      label: 'Look & support',
      fields: [
        {
          name: 'theme',
          type: 'select',
          options: SHOW_THEME_OPTIONS,
          admin: {
            condition: (data) => data?.kind !== 'syndicated',
            description: "The show's own look on wuwf.org (its colours and type, set by a developer and checked for contrast). Empty uses the station's look. A themed show also gets its own support page at its address + /support.",
          },
        },
        {
          name: 'showSupport',
          type: 'group',
          label: 'Support',
          admin: {
            description: "The donation form address with this show's attribution code is used by every page that speaks for the show (the Support block on its home page). The rest is a themed show's own support page, the membership pathway (board 24). Supporting the show means becoming a WUWF sustaining member at the station's levels: there is no subscription and no level of the show's own. The levels shown come from the Support page settings.",
          },
          fields: [
            { name: 'eyebrow', type: 'text', defaultValue: 'Support the work', admin: { condition: (data) => Boolean(data?.theme) } },
            { name: 'heading', type: 'text', admin: { condition: (data) => Boolean(data?.theme), description: 'e.g. "Support Barefoot Mary".' } },
            { name: 'intro', type: 'textarea', maxLength: 600, admin: { condition: (data) => Boolean(data?.theme), description: 'Why supporting the station supports the show. Say the gift is a tax-deductible donation to WUWF; never call it a subscription.' } },
            {
              name: 'donateUrl',
              type: 'text',
              label: 'Donation form address',
              validate: validateSupportHref,
              admin: { description: "WUWF's donation form, with this show's attribution code (\"count my gift as support for …\") built in. Empty hides the button." },
            },
            { name: 'donateLabel', type: 'text', label: 'Donation button text', defaultValue: "Give on WUWF's secure form", admin: { condition: (data) => Boolean(data?.theme) } },
            {
              name: 'questions',
              type: 'array',
              maxRows: 10,
              labels: { singular: 'Question', plural: 'Questions' },
              admin: { condition: (data) => Boolean(data?.theme) },
              fields: [
                { name: 'question', type: 'text', required: true },
                { name: 'answer', type: 'textarea', required: true, maxLength: 800 },
              ],
            },
          ],
        },
      ],
    },
    {
      label: 'Podcast feed',
      admin: { condition: (data) => data?.kind !== 'syndicated' },
      fields: [
        {
          name: 'podcastFeed',
          type: 'group',
          label: false,
          admin: {
            description: 'How podcast apps list the show (its public feed at /podcast/<slug>/rss.xml and members\' feeds). Apple asks for a category.',
          },
          fields: [
            { name: 'category', type: 'select', label: 'Apple Podcasts category', options: APPLE_CATEGORY_OPTIONS, admin: { description: 'A category, or a category › subcategory, from Apple\'s list.' } },
            { name: 'explicit', type: 'checkbox', label: 'Explicit', defaultValue: false, admin: { description: 'Tick only if episodes carry language or content Apple treats as explicit.' } },
            {
              name: 'type',
              type: 'select',
              label: 'Show type',
              defaultValue: 'episodic',
              options: [
                { label: 'Episodic (newest first; episodes stand alone)', value: 'episodic' },
                { label: 'Serial (listened to in order, from episode 1)', value: 'serial' },
              ],
            },
          ],
        },
      ],
    },
    {
      // The show's episodes and Field Notes, so they are reached from the show (a join stores nothing).
      label: 'Episodes',
      admin: { condition: (data) => data?.kind !== 'syndicated' && Boolean(data?.id) },
      fields: [
        {
          name: 'episodes',
          type: 'join',
          collection: 'posts',
          on: 'production',
          defaultSort: '-publishedAt',
          defaultLimit: 25,
          admin: { allowCreate: false, defaultColumns: ['title', '_status', 'format', 'publishedAt'], description: 'Every story that names this show, newest first. A new episode is a story: make it under Stories and choose this show.' },
        },
      ],
    },
  ],
  extraFields: [
    pathField,
    { name: 'listed', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar', description: 'Show this in the podcast directory. A syndicated program is never listed there.' } },
    legacyBox([
        { name: 'legacyPath', type: 'text', unique: true, index: true },
        { name: 'groveId', type: 'text', unique: true, index: true },
      ], 'Set by the migration. Leave empty for new shows.'),
  ],
})
