import type { CollectionConfig, RichTextFieldValidation, TextFieldSingleValidation } from 'payload'

import { publishedOrContentStaff, requirePermission } from '../../access/permissions'
import { isHttpsAddress } from '../../lib/network/original'
import { featuredMediaBlocks } from '../../blocks/body'
import { keepOnlyBlockTypes } from '../../hooks/dropUnknownBlocks'
import { bodyEditor } from '../../fields/bodyEditor'
import { embedStoryAfterChange } from '../../hooks/embedStory'
import { enforcePublishPermission } from '../../hooks/enforcePublishPermission'
import { ensureSlug } from '../../hooks/ensureSlug'
import { membersAudioGuard } from '../../hooks/membersAudioGuard'
import { episodeSeasonRules } from '../../hooks/seasonRules'
import { membersOnlyField, readableUnlessMembersOnly } from '../../lib/members/access'
import { legacyIdentityWriteOnce, pathBeforeChange, redirectOnPathChange } from '../../hooks/pathHooks'
import { pathField } from '../../fields/path'
import { distributionGroup, distributionRest } from '../../fields/distribution'
import { legacyBox } from '../../fields/legacy'
import { distributionDefaults, queueCdsDelete, queueCdsSync, stampEditorialModified } from '../../hooks/distribution'
import { restrictedBlocksGuard } from '../../hooks/restrictedBlocksGuard'
import { storyBodyMayBeEmpty } from '../../lib/story-body'
import { generatePreviewPath } from '../../utilities/generatePreviewPath'
import { stampEnd } from '../Live/hooks'
import { revalidateDelete, revalidatePost } from './hooks/revalidatePost'
import { nprChecklistEndpoint } from './nprChecklistEndpoint'

import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'
import { slugField } from 'payload'
import { PERIOD_OPTIONS } from '../../lib/unearthing/periods'
import { validateYear } from '../../lib/explore/years'

export const Posts: CollectionConfig<'posts'> = {
  slug: 'posts',
  // Editors and the roadmap call them stories; the slug (and so the generated `Post` type) stays.
  labels: { singular: 'Story', plural: 'Stories' },
  access: {
    create: requirePermission('content.write'),
    delete: requirePermission('content.publish'),
    read: publishedOrContentStaff,
    update: requirePermission('content.write'),
  },
  // This config controls what's populated by default when a post is referenced
  // https://payloadcms.com/docs/queries/select#defaultpopulate-collection-config-property
  // Type safe if the collection slug generic is passed to `CollectionConfig` - `CollectionConfig<'posts'>
  // The members-only flag is always read, so the field rules below never see a story without it (they fail closed).
  forceSelect: { membersOnly: true },
  defaultPopulate: {
    title: true,
    membersOnly: true,
    slug: true,
    path: true,
    categories: true,
    meta: {
      image: true,
      description: true,
    },
  },
  admin: {
    // What an editor scans the list for: the story, whether it is live, where it is filed, whose it is and when it went out.
    defaultColumns: ['title', '_status', 'section', 'contributors', 'publishedAt'],
    livePreview: {
      url: ({ data, req }) => generatePreviewPath({ collection: 'posts', data, req }),
    },
    preview: (data, { req }) => generatePreviewPath({ collection: 'posts', data, req }),
    useAsTitle: 'title',
  },
  // The layout (owner, 2026-12-10): the words a reader sees are in the main column (headline, dek, then the tabs); the sidebar is a few boxes in
  // the order they are used, most used first: Publishing, Filed under, Show or series, Share with public radio, then the occasional ones
  // closed, and the migration's record last. Every box is a stock `collapsible` (presentational: no field's name or stored path changes); a
  // box whose header says what it holds ("Members only: No") uses the one Label component, `components/admin/BoxLabel`.
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'dek',
      type: 'textarea',
      admin: { description: 'The sentence or two under the headline.', rows: 2 },
    },
    {
      type: 'tabs',
      tabs: [
        {
          fields: [
            {
              name: 'featuredMedia',
              type: 'blocks',
              label: 'Featured media',
              maxRows: 1,
              blocks: featuredMediaBlocks,
              // Stored as JSON, a blocks field keeps any block type it is given; relational storage dropped one it did not offer.
              hooks: { beforeChange: [keepOnlyBlockTypes(featuredMediaBlocks.map((b) => b.slug))] },
              admin: { description: 'The picture, gallery or video that opens the story. Add one.' },
            },
            {
              name: 'featuredAudio',
              type: 'upload',
              relationTo: 'audio',
              label: 'Featured audio',
              access: { read: readableUnlessMembersOnly },
              admin: { description: 'The audio version of this story, for the main player. Optional.' },
            },
            {
              name: 'content',
              type: 'richText',
              editor: bodyEditor,
              label: false,
              required: true,
              // A members-only story's body is never read out to the public (its title, teaser and picture are).
              access: { read: readableUnlessMembersOnly },
              // Required, except for a story carried by its audio, video or photo (Grove has audio-only pieces).
              validate: (async (value, options) => {
                if (storyBodyMayBeEmpty(options.data as never)) return true
                return (options.editor as unknown as { validate: (v: unknown, o: unknown) => Promise<string | true> }).validate(value, options)
              }) as RichTextFieldValidation,
            },
          ],
          label: 'Story',
        },
        {
          // A live blog's updates are a working surface, too big for a sidebar box. The words above the updates are the Story tab's body.
          label: 'Live blog',
          admin: { condition: (data) => data?.format === 'live' },
          fields: [
            {
              name: 'live',
              type: 'group',
              label: false,
              admin: { description: 'The words above the updates go in the Story tab; post the updates themselves under "Updates" below.' },
              fields: [
                {
                  name: 'coverage',
                  type: 'select',
                  defaultValue: 'live',
                  options: [
                    { label: 'Live: still updating', value: 'live' },
                    { label: 'Ended', value: 'ended' },
                  ],
                  admin: { description: 'Live shows a "Live" label and checks for new updates. Ended stops both and keeps the page as a record. Only a publisher can end a blog.' },
                },
                { name: 'endedAt', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' }, description: 'Set when the blog is ended.', condition: (_, s) => s?.coverage === 'ended' } },
                {
                  name: 'pinned',
                  type: 'relationship',
                  relationTo: 'live-updates',
                  hasMany: true,
                  maxRows: 3,
                  admin: { description: 'Up to three updates to keep at the top, above the newest. Choose from this blog\'s updates.' },
                },
                {
                  name: 'updates',
                  type: 'join',
                  collection: 'live-updates',
                  on: 'livePost',
                  defaultSort: '-postedAt',
                  defaultLimit: 25,
                  admin: { defaultColumns: ['headline', 'postedAt'], description: 'Every update in this blog. Use "Create new" to post one; it is live as soon as it is saved.' },
                },
              ],
            },
          ],
        },
        {
          name: 'meta',
          label: 'SEO',
          fields: [
            OverviewField({
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
              imagePath: 'meta.image',
            }),
            MetaTitleField({
              hasGenerateFn: true,
            }),
            MetaImageField({
              relationTo: 'media',
            }),

            MetaDescriptionField({}),
            PreviewField({
              // if the `generateUrl` function is configured
              hasGenerateFn: true,

              // field paths to match the target field for data
              titlePath: 'meta.title',
              descriptionPath: 'meta.description',
            }),
          ],
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Publishing',
      admin: { position: 'sidebar' },
      fields: [
        {
          name: 'publishedAt',
          type: 'date',
          admin: {
            date: {
              pickerAppearance: 'dayAndTime',
            },
          },
          hooks: {
            beforeChange: [
              ({ siblingData, value }) => {
                if (siblingData._status === 'published' && !value) {
                  return new Date()
                }
                return value
              },
            ],
          },
        },
        pathField,
        slugField(),
      ],
    },
    {
      type: 'collapsible',
      label: 'Filed under',
      admin: { position: 'sidebar' },
      fields: [
        {
          name: 'section',
          type: 'relationship',
          relationTo: 'sections',
          admin: {
            description: 'Local News, Commentary... The first part of the story\'s address, made at first publish and then fixed.',
          },
        },
        {
          name: 'contributors',
          type: 'relationship',
          label: 'Byline',
          admin: { description: 'Who wrote or produced it, in byline order.' },
          hasMany: true,
          relationTo: 'contributors',
        },
        {
          name: 'categories',
          type: 'relationship',
          label: 'Topics',
          hasMany: true,
          relationTo: 'categories',
        },
        {
          name: 'format',
          type: 'select',
          required: true,
          defaultValue: 'web',
          options: [
            { label: 'Story', value: 'web' },
            { label: 'Audio story', value: 'audio' },
            { label: 'Video story', value: 'video' },
            { label: 'Live blog', value: 'live' },
          ],
        },
      ],
    },
    {
      // A news story belongs to no show or series, so this box is closed; its header says what is set.
      type: 'collapsible',
      label: 'Show or series',
      admin: { components: { Label: { path: '@/components/admin/BoxLabel#BoxLabel', clientProps: { box: 'show' } } }, position: 'sidebar', initCollapsed: true },
      fields: [
        { name: 'production', type: 'relationship', relationTo: 'productions', label: 'Show', filterOptions: { kind: { equals: 'original' } }, admin: { description: 'The WUWF show this episode or Field Note belongs to. A syndicated program has no episodes here.' } },
        {
          name: 'season',
          type: 'relationship',
          relationTo: 'seasons',
          index: true,
          filterOptions: ({ data }) => (data?.production ? { production: { equals: typeof data.production === 'object' ? data.production.id : data.production } } : false),
          admin: { condition: (data) => Boolean(data?.production) && data?.format === 'audio', description: "The show's season this episode belongs to." },
        },
        {
          type: 'row',
          admin: { condition: (data) => Boolean(data?.production) && data?.format === 'audio' },
          fields: [
            { name: 'episodeNumber', type: 'number', min: 0, label: 'Episode', admin: { step: 1, width: '40%', description: 'Shown as "Ep. 2". 0 is allowed. Used once per season.' } },
            {
              name: 'episodeType',
              type: 'select',
              label: 'Type',
              defaultValue: 'full',
              options: [
                { label: 'Episode', value: 'full' },
                { label: 'Trailer', value: 'trailer' },
                { label: 'Bonus', value: 'bonus' },
              ],
              admin: { width: '60%' },
            },
          ],
        },
        {
          name: 'fieldNoteKind',
          type: 'select',
          label: 'Field Note type',
          options: [
            { label: 'Essay', value: 'essay' },
            { label: 'Primary source', value: 'primary-source' },
            { label: 'Analysis', value: 'analysis' },
            { label: 'Interview', value: 'interview' },
            { label: 'Deep dive', value: 'deep-dive' },
          ],
          admin: {
            condition: (data) => Boolean(data?.production) && data?.format !== 'audio',
            description: "A story that belongs to a themed show and is not an episode is one of its Field Notes (board 21). The type is the label shown on it.",
          },
        },
        { name: 'series', type: 'relationship', relationTo: 'series', admin: { description: 'A run of stories on one subject, e.g. "After Isaias".' } },
      ],
    },
    {
      // WUWF Sports (2026-12-17). A recap or feature names the game it covers, so the game band, the box score and "More from this game" can follow it.
      // Closed, and plainly labeled: most stories are not about a game.
      type: 'collapsible',
      label: 'Sports coverage',
      admin: { position: 'sidebar', initCollapsed: true },
      fields: [
        { name: 'game', type: 'relationship', relationTo: 'games', index: true, admin: { description: 'The game, meet or match this story covers. Shows the game band and links the box score.' } },
        { name: 'team', type: 'relationship', relationTo: 'teams', index: true, admin: { description: 'The program the story is about, when it is not about one game (a profile, a season review).' } },
      ],
    },
    {
      // Every WUWF story has it (on by default for original reporting, `distributionDefaults`); what editors act on is NPR's checklist.
      type: 'collapsible',
      label: 'Share with public radio',
      admin: { components: { Label: { path: '@/components/admin/BoxLabel#BoxLabel', clientProps: { box: 'share' } } }, position: 'sidebar', condition: (data) => (data?.source ?? 'wuwf') === 'wuwf' },
      fields: [distributionGroup],
    },
    {
      type: 'collapsible',
      label: 'Members only',
      admin: { components: { Label: { path: '@/components/admin/BoxLabel#BoxLabel', clientProps: { box: 'members' } } }, position: 'sidebar', initCollapsed: true },
      fields: [
        membersOnlyField('For WUWF members only (a members\' episode or Field Note). The title, teaser and picture stay public and the story is listed with a "Members" label; its body and audio are not shown to the public. Its featured audio must be a members-only file.'),
      ],
    },
    {
      type: 'collapsible',
      label: 'Funding & sponsor messages',
      admin: { components: { Label: { path: '@/components/admin/BoxLabel#BoxLabel', clientProps: { box: 'funding' } } }, position: 'sidebar', initCollapsed: true },
      fields: [
        {
          name: 'fellowship',
          type: 'relationship',
          relationTo: 'fellowships',
          admin: { description: 'Attach, don\'t paste: funder acknowledgments follow from this.' },
        },
        {
          name: 'noPlacements',
          type: 'checkbox',
          defaultValue: false,
          label: 'No sponsor messages on this story',
          admin: {
            description:
              'Tick for a story where a sponsor message would be wrong beside it (a death, a disaster, a sensitive investigation). The story page then draws no sponsor tiles. Live blogs and members-only stories never carry them whether or not this is ticked.',
          },
        },
      ],
    },
    {
      type: 'collapsible',
      label: 'Source & brand',
      admin: { components: { Label: { path: '@/components/admin/BoxLabel#BoxLabel', clientProps: { box: 'source' } } }, position: 'sidebar', initCollapsed: true },
      fields: [
        {
          name: 'source',
          type: 'select',
          required: true,
          defaultValue: 'wuwf',
          options: [
            { label: 'WUWF', value: 'wuwf' },
            { label: 'NPR', value: 'npr' },
            { label: 'Wire or partner', value: 'wire' },
          ],
          admin: {
            description:
              'NPR and wire stories are not WUWF\'s to archive separately: they are re-pulled from NPR, not migrated as our own. Editors may edit them like any other story.',
          },
        },
        {
          name: 'original',
          type: 'group',
          label: 'Original story',
          admin: {
            // Only a story from another station or from NPR has an original elsewhere.
            condition: (data) => data?.source !== 'wuwf',
            description: 'Where the original lives and who gets the credit. The story\'s canonical link points here, so search engines know it is a copy.',
          },
          fields: [
            {
              name: 'url',
              type: 'text',
              label: 'Original address',
              validate: ((value: unknown) => {
                if (value === undefined || value === null || value === '') return true
                return isHttpsAddress(value) ? true : 'Use the full address, starting with https://'
              }) as TextFieldSingleValidation,
              admin: { description: 'The publisher\'s own address for this story (https).' },
            },
            {
              name: 'credit',
              type: 'text',
              label: 'Credit line',
              admin: { description: 'The station or outlet that wrote it, as it should read: "WLRN", "Florida News Exchange".' },
            },
            {
              name: 'cdsId',
              type: 'text',
              label: 'NPR CDS document id',
              unique: true,
              index: true,
              admin: { readOnly: true, description: 'Set when the story is published from the Network queue. A re-pull matches on it, so the story cannot be duplicated.' },
            },
          ],
        },
        {
          name: 'publishingIdentity',
          type: 'relationship',
          relationTo: 'publishing-identities',
          label: 'Brand',
          admin: { description: 'The brand this appears under (WUWF News, The Voyager…). Empty: WUWF News.' },
        },
      ],
    },
    {
      // Unearthing Florida's episodes: the place and time an episode is about, for the hub's map and timeline. Only an episode of a show has them.
      type: 'collapsible',
      label: 'Unearthing Florida',
      admin: { position: 'sidebar', initCollapsed: true, condition: (data) => Boolean(data?.production) && data?.format === 'audio' },
      fields: [
        {
          name: 'site',
          type: 'relationship',
          relationTo: 'sites',
          label: 'Place',
          admin: { description: 'The place this episode is about. Shown on the hub\'s map.' },
        },
        {
          name: 'period',
          type: 'select',
          options: PERIOD_OPTIONS,
          admin: { description: 'Where this episode falls on the timeline. Used for the years below when they are empty.' },
        },
        {
          type: 'row',
          fields: [
            { name: 'yearStart', type: 'number', label: 'From (year)', validate: validateYear, admin: { step: 1, width: '50%', description: 'The first year the episode is about. Negative for BCE (-1000 is 1000 BCE); there is no year 0.' } },
            { name: 'yearEnd', type: 'number', label: 'To (year)', validate: validateYear, admin: { step: 1, width: '50%', description: 'The last year. The same as From for a single year. Drives the Explore time window.' } },
          ],
        },
      ],
    },
    legacyBox([
      {
        name: 'legacyPath',
        type: 'text',
        unique: true,
        index: true,
        admin: { description: 'The Grove path this came from, e.g. /local-news/2026-10-16/a-story. Set by the migration and then fixed; the live address is the address field above.' },
      },
      {
        name: 'groveId',
        type: 'text',
        unique: true,
        index: true,
        admin: { description: 'Grove\'s contentId for this page (a UUID). Set by the migration and then fixed; a re-run matches on it, so it cannot duplicate.' },
      },
      {
        name: 'modifiedAt',
        type: 'date',
        admin: { description: 'When Grove last modified this page (its dateModifiedISO). Kept apart from the date this record was last saved here.' },
      },
      {
        name: 'nprId',
        type: 'text',
        unique: true,
        index: true,
        admin: { description: 'NPR\'s identifier for this item, when it has one.' },
      },
    ]),
    ...distributionRest,
  ],
  hooks: {
    beforeValidate: [ensureSlug('title')],
    beforeChange: [
      enforcePublishPermission,
      pathBeforeChange('posts'),
      legacyIdentityWriteOnce,
      restrictedBlocksGuard(['content']),
      membersAudioGuard,
      episodeSeasonRules,
      stampEnd,
      distributionDefaults,
      stampEditorialModified,
    ],
    afterChange: [redirectOnPathChange, revalidatePost, embedStoryAfterChange, queueCdsSync],
    beforeDelete: [queueCdsDelete],
    afterDelete: [revalidateDelete],
  },
  endpoints: [nprChecklistEndpoint],
  versions: {
    drafts: {
      autosave: {
        interval: 100, // We set this interval for optimal live preview
      },
      schedulePublish: true,
    },
    maxPerDoc: 50,
  },
}
