import type { TemplateSetId } from '@/lib/page-sets/registry'
import { recordPageField } from '@/fields/recordPage'
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, CollectionBeforeChangeHook, CollectionConfig, Field, Tab } from 'payload'
import { slugField } from 'payload'

import { anyone } from '../../access/anyone'
import { requirePermission } from '../../access/permissions'
import { ensureSlug } from '../../hooks/ensureSlug'
import {
  revalidateCollection,
  revalidateCollectionDelete,
} from '../../hooks/revalidateUnderwriting'

/**
 * Fellowships, series and productions are the only things an underwriting agreement can attach to.
 * (A topic is navigation, a publishing identity is attribution; neither is ever underwritten.) One
 * factory keeps the three alike so the resolution rules apply to them identically.
 */
export function fundableCollection(opts: {
  slug: 'fellowships' | 'series' | 'productions'
  singular: string
  plural: string
  description: string
  /** Right under the title: the fields that decide the rest of the form (a show's kind) or say what the record is at a glance (a fellowship's fellow and term). */
  leadFields?: Field[]
  extraFields?: Field[]
  /** Tabs for a long form. The first tab starts with the summary and hero image; `extraFields` then follow the tabs. */
  tabs?: Tab[]
  /** The template set whose pages draw this collection's records: adds the "Page" box and column (`fields/recordPage.ts`). */
  pageSet?: TemplateSetId
  beforeChange?: CollectionBeforeChangeHook[]
  afterChange?: CollectionAfterChangeHook[]
  afterDelete?: CollectionAfterDeleteHook[]
}): CollectionConfig {
  const basics: Field[] = [
    { name: 'summary', type: 'textarea', admin: { description: 'One or two sentences, shown on cards and hubs.' } },
    { name: 'heroImage', type: 'upload', relationTo: 'media' },
  ]
  return {
    slug: opts.slug,
    labels: { singular: opts.singular, plural: opts.plural },
    access: {
      read: anyone,
      create: requirePermission('content.write'),
      update: requirePermission('content.write'),
      delete: requirePermission('content.publish'),
    },
    admin: { useAsTitle: 'title', description: opts.description, defaultColumns: ['title', 'slug', ...(opts.pageSet ? ['recordPage'] : []), 'updatedAt'] },
    fields: [
      { name: 'title', type: 'text', required: true },
      ...(opts.leadFields ?? []),
      slugField(),
      ...(opts.tabs?.length
        ? [{ type: 'tabs', tabs: [{ ...opts.tabs[0], fields: [...basics, ...opts.tabs[0].fields] }, ...opts.tabs.slice(1)] } as Field]
        : basics),
      ...(opts.extraFields ?? []),
      ...(opts.pageSet ? [recordPageField(opts.pageSet)] : []),
      {
        name: 'agreements',
        type: 'relationship',
        relationTo: 'underwriting-agreements',
        hasMany: true,
        // Attaching a funder is a commercial decision, not an editorial one.
        access: {
          create: ({ req }) => Boolean(req.user?.roles?.some((r: string) => r === 'sponsorship' || r === 'administrator')),
          update: ({ req }) => Boolean(req.user?.roles?.some((r: string) => r === 'sponsorship' || r === 'administrator')),
        },
        admin: {
          position: 'sidebar',
          description: 'Underwriting agreements acknowledged on everything in this collection. Managed by the sponsorship team.',
        },
      },
    ],
    hooks: {
      beforeValidate: [ensureSlug('title')],
      ...(opts.beforeChange ? { beforeChange: opts.beforeChange } : {}),
      afterChange: [revalidateCollection, ...(opts.afterChange ?? [])],
      afterDelete: [revalidateCollectionDelete, ...(opts.afterDelete ?? [])],
    },
  }
}
