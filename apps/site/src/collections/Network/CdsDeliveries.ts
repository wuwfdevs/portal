import type { CollectionConfig } from 'payload'

import { requirePermission } from '../../access/permissions'

/**
 * What the site has told NPR's Content Distribution Service about each WUWF story (`CDS-DISTRIBUTION.md`, sections 3 and 8): one record per
 * story, written only by the sending job (`jobs/cdsSync.ts`, through the Local API with access overridden). Staff read it; nobody edits it.
 *
 * It is its own collection, not fields on the story, so the job never saves a story: a system save of a story whose latest version is an
 * editor's draft would publish over the draft.
 */
export const CDS_DELIVERY_STATUSES = ['not-eligible', 'pending', 'sent', 'dry-run', 'removed', 'failed'] as const
export type CdsDeliveryStatus = (typeof CDS_DELIVERY_STATUSES)[number]

const never = () => false

export const CdsDeliveries: CollectionConfig = {
  slug: 'cds-deliveries',
  labels: { singular: 'NPR network delivery', plural: 'NPR network deliveries' },
  access: { read: requirePermission('content.write'), create: never, update: never, delete: never },
  admin: {
    useAsTitle: 'documentId',
    defaultColumns: ['post', 'status', 'documentId', 'lastSentAt', 'message'],
    description: 'What the site last sent to NPR\'s network for each WUWF story. Written by the system; a story\'s own page shows its row.',
  },
  fields: [
    { name: 'post', type: 'relationship', relationTo: 'posts', unique: true, index: true, admin: { readOnly: true } },
    { name: 'documentId', type: 'text', label: 'Document id', unique: true, index: true, admin: { readOnly: true } },
    {
      name: 'legacyId',
      type: 'text',
      label: 'Grove-era document id',
      index: true,
      admin: { readOnly: true, description: 'The document Grove sent for this story, when it is known. Left as it is unless NPR lets the site take it over.' },
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: 'Not shared', value: 'not-eligible' },
        { label: 'Waiting to send', value: 'pending' },
        { label: 'Sent', value: 'sent' },
        { label: 'Would send (trial run)', value: 'dry-run' },
        { label: 'Taken down', value: 'removed' },
        { label: 'Failed', value: 'failed' },
      ],
      admin: { readOnly: true },
    },
    { name: 'lastSentAt', type: 'date', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'lastSentHash', type: 'text', admin: { readOnly: true, description: 'The hash of the document last sent. An unchanged document is not sent again.' } },
    { name: 'message', type: 'textarea', admin: { readOnly: true, description: 'Why it was not sent, what NPR answered, or what was left out.' } },
    { name: 'document', type: 'json', admin: { readOnly: true, description: 'The document as last built (sent, or in a trial run what would have been sent).' } },
  ],
}
