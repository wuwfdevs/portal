import type { CollectionConfig } from 'payload'

import { requirePermission } from '../../access/permissions'
import { revalidateSports, revalidateSportsDelete } from './hooks'

/**
 * A UWF athletics program that WUWF Sports covers ("Women's Basketball"). Opponents are not teams here: a game names its opponent as text, because the
 * station follows one school's programs, not a league. A team has no stored record: it is derived from its finished games (`lib/sports/record`).
 *
 * Public data, no drafts: these rows are written by the schedule import as often as by an editor, and a draft row would need a version row the admin
 * cannot open without (CLAUDE.md, "Data visualization"). Read by anyone, written by content staff, deleted by publishers.
 */
export const Teams: CollectionConfig = {
  slug: 'teams',
  labels: { singular: 'Team', plural: 'Teams' },
  access: {
    read: () => true,
    create: requirePermission('content.write'),
    update: requirePermission('content.write'),
    delete: requirePermission('content.publish'),
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'sport', 'conference', 'active', 'updatedAt'],
    description: 'A UWF program WUWF covers. Its schedule and record come from its games.',
  },
  hooks: { afterChange: [revalidateSports], afterDelete: [revalidateSportsDelete] },
  fields: [
    { name: 'name', type: 'text', required: true, admin: { description: 'As a reader says it: "Women\'s Basketball", "Football", "Swimming & Diving".' } },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      validate: (value: unknown) => (typeof value === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) ? true : 'Lowercase letters, numbers and single hyphens only, e.g. womens-basketball.'),
      admin: { position: 'sidebar', description: 'The end of the team page\'s address. Fixed once readers have links to it.' },
    },
    {
      name: 'sport',
      type: 'text',
      required: true,
      index: true,
      admin: { description: 'The sport, without the gender: "Basketball", "Swimming & Diving". Teams of one sport are grouped under it.' },
    },
    {
      name: 'gender',
      type: 'select',
      required: true,
      defaultValue: 'women',
      options: [
        { label: 'Women', value: 'women' },
        { label: 'Men', value: 'men' },
        { label: 'Coed or open', value: 'coed' },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'kind',
      type: 'select',
      required: true,
      defaultValue: 'contest',
      options: [
        { label: 'Head-to-head games', value: 'contest' },
        { label: 'Meets and invitationals (no win or loss)', value: 'meet' },
      ],
      admin: { position: 'sidebar', description: 'Cross country, swimming, golf and track compete in meets: a result is a place, not a score.' },
    },
    { name: 'conference', type: 'text', index: true, admin: { position: 'sidebar', description: 'ASUN, UAC… The conference this program plays in. Leave empty for an independent.' } },
    { name: 'active', type: 'checkbox', defaultValue: true, admin: { position: 'sidebar', description: 'Off for a program WUWF no longer covers. Its old games stay.' } },
    { name: 'sortOrder', type: 'number', defaultValue: 100, admin: { position: 'sidebar', step: 1, description: 'Where it sits in the "Every program" list. Smaller first.' } },
    { name: 'summary', type: 'text', maxLength: 160, admin: { description: 'One line under the team\'s name on its page. Optional.' } },
    { name: 'image', type: 'upload', relationTo: 'media', admin: { description: 'A lead picture for the team page. Optional.' } },
    {
      type: 'collapsible',
      label: 'Athletics site (for the import)',
      admin: { initCollapsed: true, description: 'How this program is named on the official athletics site. The schedule import matches on these; nothing here is shown to readers except the roster link.' },
      fields: [
        { name: 'athleticsSportId', type: 'number', index: true, admin: { step: 1, description: 'The sport_id in the athletics site\'s calendar feed. Only enter one you have seen in the feed.' } },
        { name: 'athleticsPath', type: 'text', admin: { description: 'The sport\'s address on the athletics site: "womens-basketball".' } },
        { name: 'rosterUrl', type: 'text', admin: { description: 'Where the roster and bios are. WUWF links to it and does not copy it.' } },
      ],
    },
  ],
}
