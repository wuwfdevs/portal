import type { CollectionConfig } from 'payload'

import { requirePermission } from '../../access/permissions'
import { validateHttpsUrl } from '../../lib/sports/links'
import { revalidateSports, revalidateSportsDelete } from './hooks'

/**
 * A conference standings table for one team and season. The columns differ by conference and sport (ASUN women's basketball and UAC football publish different
 * ones), so a table stores its own header and its rows as text cells exactly as the conference printed them; the page draws them and highlights West Florida's row.
 * Imported from the conference's page, or entered by the desk when the import cannot read it; `source` says which and the page prints it.
 */
export const Standings: CollectionConfig = {
  slug: 'standings',
  labels: { singular: 'Standings table', plural: 'Standings' },
  access: {
    read: () => true,
    create: requirePermission('content.write'),
    update: requirePermission('content.write'),
    delete: requirePermission('content.publish'),
  },
  admin: {
    useAsTitle: 'label',
    defaultColumns: ['label', 'source', 'fetchedAt', 'updatedAt'],
    description: 'A conference table for one team and season. The columns are whatever the conference prints.',
  },
  hooks: {
    beforeChange: [
      ({ data, originalDoc }) => {
        const conf = data.conference ?? originalDoc?.conference
        const season = data.seasonLabel ?? originalDoc?.seasonLabel
        return { ...data, label: [conf, season].filter(Boolean).join(' · ') || 'Standings' }
      },
    ],
    afterChange: [revalidateSports],
    afterDelete: [revalidateSportsDelete],
  },
  fields: [
    { name: 'team', type: 'relationship', relationTo: 'teams', required: true, index: true },
    { name: 'seasonLabel', type: 'text', required: true, index: true, admin: { description: '"2026-27".' } },
    { name: 'conference', type: 'text', required: true, admin: { description: '"ASUN", "UAC". As the table is titled.' } },
    { name: 'highlight', type: 'text', defaultValue: 'West Florida', admin: { description: 'The school name as the table prints it: this row is highlighted.' } },
    {
      name: 'columns',
      type: 'array',
      required: true,
      minRows: 2,
      admin: { description: 'The header, in order. The first column is the school.' },
      fields: [{ name: 'label', type: 'text', required: true }],
    },
    {
      name: 'rows',
      type: 'array',
      admin: { description: 'One row per school, in the order the conference prints them.' },
      fields: [
        { name: 'school', type: 'text', required: true, admin: { width: '30%' } },
        {
          name: 'cells',
          type: 'array',
          admin: { description: 'One cell per column after the school, as printed ("5-7", ".417", "W2").' },
          fields: [{ name: 'value', type: 'text' }],
        },
      ],
    },
    {
      name: 'source',
      type: 'select',
      required: true,
      defaultValue: 'desk',
      options: [
        { label: 'Imported from the conference\'s site', value: 'feed' },
        { label: 'Entered by the WUWF desk', value: 'desk' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'sourceUrl', type: 'text', validate: validateHttpsUrl, admin: { position: 'sidebar', description: 'The conference page this table was read from. Shown to readers as the source.' } },
    { name: 'fetchedAt', type: 'date', admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' }, description: 'When the import last read it.' } },
    { name: 'note', type: 'text', admin: { description: 'A short note under the table: "Updated after Tuesday\'s games."' } },
    { name: 'label', type: 'text', admin: { hidden: true } },
  ],
}
