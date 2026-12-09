import { ensureSlug } from '../../hooks/ensureSlug'
import { legacyIdentityWriteOnce, pathBeforeChange, redirectOnPathChange } from '../../hooks/pathHooks'
import { pathField } from '../../fields/path'
import { bodyEditor } from '../../fields/bodyEditor'
import type { CollectionConfig } from 'payload'
import type { Config } from '../../payload-types'

import { requirePermission } from '../../access/permissions'
import { pagesCreate, pagesRead, pagesUpdate } from '../../access/pages'
import { enforcePageSet } from '../../hooks/enforcePageSet'
import { blocksOfferedFor } from '../../blocks/sections/registry'
import { sectionBlockDefinitions } from '../../blocks/sections/registry'
import { PAGE_SETS, PAGE_SET_IDS, isTemplateSetId } from '../../lib/page-sets/registry'
import { hasSectionsBelow } from '../../lib/page-templates/arrangement'
import { RECORD_FIELD } from '../../lib/page-templates/record'
import { PAGE_THEMES } from '../../lib/page-themes/themes'
import { duplicateAnchors } from '../../lib/sections-anchors'
import { restrictedBlocksGuard } from '../../hooks/restrictedBlocksGuard'
import { slugField, validations } from 'payload'

import { demoteOtherHomePages, guardHomePage, isHomeField } from '@/hooks/homePage'
import { demoteOtherShowHomePages, guardShowHome, isShowHomeField, navHiddenField, showField } from '@/hooks/showHomePage'
import { guardRecordPage, previewFields, recordFields } from '@/hooks/recordPage'
import { recordPagesEndpoint } from './recordPagesEndpoint'
import { populatePublishedAt } from '../../hooks/populatePublishedAt'
import { generatePagePreviewPath } from '../../utilities/generatePreviewPath'
import { revalidateDelete, revalidatePage } from './hooks/revalidatePage'

import {
  MetaDescriptionField,
  MetaImageField,
  MetaTitleField,
  OverviewField,
  PreviewField,
} from '@payloadcms/plugin-seo/fields'

export const Pages: CollectionConfig<'pages'> = {
  slug: 'pages',
  access: {
    // Who edits a page depends on its page set (access/pages.ts, lib/page-sets/registry.ts); enforcePageSet checks the set itself.
    create: pagesCreate,
    delete: requirePermission('content.publish'),
    read: pagesRead,
    update: pagesUpdate,
  },
  // This config controls what's populated by default when a page is referenced
  // https://payloadcms.com/docs/queries/select#defaultpopulate-collection-config-property
  // Type safe if the collection slug generic is passed to `CollectionConfig` - `CollectionConfig<'pages'>
  defaultPopulate: {
    title: true,
    slug: true,
    path: true,
    isHome: true,
    show: true,
    isShowHome: true,
  },
  admin: {
    defaultColumns: ['title', 'path', 'updatedAt'],
    // A template is previewed at a record's address, and the button names it ("Preview on Local News", board 29f).
    components: { edit: { PreviewButton: '@/components/admin/Templates/PreviewOn#PreviewOn' } },
    livePreview: {
      url: ({ data, req }) => generatePagePreviewPath({ data, req }),
    },
    preview: (data, { req }) => generatePagePreviewPath({ data, req }),
    useAsTitle: 'title',
  },
  fields: [
    // What a page in a template set is (the template, or one record's own page), with the template's "Previewing on", above everything else.
    { name: 'templateNotice', type: 'ui', admin: { components: { Field: '@/components/admin/Templates/TemplateNotice#TemplateNotice' } } },
    {
      name: 'title',
      type: 'text',
      required: true,
    },
    {
      name: 'template',
      type: 'select',
      required: true,
      defaultValue: 'standard',
      options: [
        { label: 'Standard page: a title, a short lead and a body', value: 'standard' },
        { label: 'Sections: an ordered list of section blocks', value: 'sections' },
      ],
      // A page in a template set is always a page of sections (`hooks/recordPage.ts`), so it is not offered there.
      admin: { position: 'sidebar', description: 'The structure of the page. A developer adds templates; staff fill them in.', condition: (data) => !isTemplateSetId(data?.pageSet) },
    },
    {
      name: 'pageSet',
      type: 'select',
      options: PAGE_SET_IDS.map((id) => ({ label: PAGE_SETS[id].name, value: id })),
      admin: {
        position: 'sidebar',
        condition: (_, { template }) => template === 'sections',
        description: 'The group this page belongs to: it sets who may edit the page, its look, its sub-navigation and which section types can be added. Leave empty for a stand-alone page.',
      },
    },
    {
      name: 'theme',
      type: 'select',
      options: Object.values(PAGE_THEMES).filter((t) => t.built).map((t) => ({ label: t.label, value: t.id })),
      admin: { position: 'sidebar', condition: (_, { template }) => template === 'sections', description: 'Empty: the page set\'s theme.' },
    },
    showField,
    ...recordFields,
    ...previewFields,
    // Board 29f: "Used by", "Give a <record> its own page" and "Who edits" on a template; who edits on a record's own page (the way back is in the notice at the top).
    { name: 'templatePanel', type: 'ui', admin: { position: 'sidebar', components: { Field: '@/components/admin/Templates/TemplatePanel#TemplatePanel' } } },
    isShowHomeField,
    {
      type: 'row',
      // A page in a template set has no address of its own, so it is in no page strip and asks nothing of search engines (the record's page does).
      admin: { condition: (_, { template, pageSet }) => template === 'sections' && !isTemplateSetId(pageSet) },
      fields: [
        { name: 'navLabel', type: 'text', admin: { width: '60%', description: 'The page\'s name in its set\'s sub-navigation. Empty: the title.' } },
        { name: 'navOrder', type: 'number', admin: { width: '40%', description: 'Lowest first. Empty: after the numbered pages.' } },
      ],
    },
    navHiddenField,
    {
      type: 'row',
      admin: { condition: (_, { template, pageSet }) => template === 'sections' && !isTemplateSetId(pageSet) },
      fields: [
        { name: 'noindex', type: 'checkbox', defaultValue: false, admin: { width: '50%', description: 'Ask search engines not to list this page.' } },
        { name: 'noReferrer', type: 'checkbox', defaultValue: false, admin: { width: '50%', description: 'Do not tell the sites it links to where the visitor came from.' } },
      ],
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Sections',
          admin: { condition: (_, { template }) => template === 'sections' },
          fields: [
            // Board 29f: what the template draws, shown locked where it falls among the sections (`components/admin/Templates/TemplateRows`). Nothing on other pages.
            { name: 'templateRowsTop', type: 'ui', admin: { components: { Field: '@/components/admin/Templates/TemplateRows#TemplateRowsTop' } } },
            {
              name: 'sections',
              type: 'blocks',
              // Defined once in the config's root `blocks`; the picker offers the library plus the page set's own blocks.
              blocks: [],
              blockReferences: sectionBlockDefinitions.map((b) => b.slug) as Array<keyof Config['blocks']>,
              filterOptions: ({ siblingData }) => blocksOfferedFor((siblingData as { pageSet?: string } | undefined)?.pageSet),
              admin: { initCollapsed: true, components: { Label: '@/components/admin/Templates/TemplateRows#SectionsLabel' } },
              // Payload's own check (including filterOptions) first, then one anchor may name only one section of the page.
              validate: async (value, options) => {
                const base = await validations.blocks(value, options as never)
                if (base !== true) return base
                const below = (options as { siblingData?: { sectionsBelow?: Array<{ anchor?: unknown }> | null } }).siblingData?.sectionsBelow ?? []
                const dupes = duplicateAnchors([...((value as Array<{ anchor?: unknown }> | null | undefined) ?? []), ...below])
                return dupes.length > 0 ? `Two sections use the anchor ${dupes.map((d) => `"${d}"`).join(', ')}. Each anchor can name one section.` : true
              },
            },
            { name: 'templateRowsMiddle', type: 'ui', admin: { components: { Field: '@/components/admin/Templates/TemplateRows#TemplateRowsMiddle' } } },
            {
              name: 'sectionsBelow',
              type: 'blocks',
              label: 'Below the list',
              labels: { singular: 'Section', plural: 'Sections' },
              // A section's or topic's template (`PAGE-BLOCKS.md` → Templates; board 29f): the sections after the record's list. Other pages have none (`hooks/recordPage.ts`).
              blocks: [],
              blockReferences: sectionBlockDefinitions.map((b) => b.slug) as Array<keyof Config['blocks']>,
              filterOptions: ({ siblingData }) => blocksOfferedFor((siblingData as { pageSet?: string } | undefined)?.pageSet),
              admin: {
                initCollapsed: true,
                condition: (data) => isTemplateSetId(data?.pageSet) && hasSectionsBelow(data.pageSet),
                description: 'Drawn after the stories, the short videos and the sponsor band.',
              },
            },
            { name: 'templateRowsEnd', type: 'ui', admin: { components: { Field: '@/components/admin/Templates/TemplateRows#TemplateRowsEnd' } } },
          ],
        },
        {
          // A set's template only: the records drawn with a page of their own instead (board 29f, "Sections with their own page").
          label: 'Own pages',
          admin: { condition: (data) => isTemplateSetId(data?.pageSet) && !data?.[RECORD_FIELD[data.pageSet]] },
          fields: [{ name: 'ownPages', type: 'ui', admin: { components: { Field: '@/components/admin/Templates/TemplatePanel#OwnPagesList' } } }],
        },
        {
          label: 'Page',
          admin: { condition: (_, { template }) => template !== 'sections' },
          fields: [
            { name: 'summary', type: 'textarea', admin: { description: 'A short lead shown under the title. Optional.' } },
            { name: 'body', type: 'richText', editor: bodyEditor, label: 'Body', admin: { description: 'Text, pictures, audio, video and embeds, the same blocks as a story.' } },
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
      name: 'publishedAt',
      type: 'date',
      admin: {
        position: 'sidebar',
      },
    },
    {
      name: 'legacy',
      type: 'group',
      label: 'From Grove',
      admin: { position: 'sidebar', description: 'Set by the migration. Leave empty for new work.' },
      fields: [
        {
          name: 'legacyPath',
          type: 'text',
          unique: true,
          index: true,
          admin: { description: 'The Grove path this came from, e.g. /local-news/2026-10-16/a-story. Set by the migration and then fixed; the live address is the address field.' },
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
      ],
    },
    pathField,
    slugField(),
    isHomeField,
  ],
  endpoints: [recordPagesEndpoint],
  hooks: {
    beforeValidate: [ensureSlug('title')],
    afterChange: [demoteOtherHomePages, demoteOtherShowHomePages, redirectOnPathChange, revalidatePage],
    beforeChange: [enforcePageSet, guardHomePage, guardShowHome, guardRecordPage, restrictedBlocksGuard(['body', 'sections', 'sectionsBelow']), pathBeforeChange('pages'), legacyIdentityWriteOnce, populatePublishedAt],
    afterDelete: [revalidateDelete],
  },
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
