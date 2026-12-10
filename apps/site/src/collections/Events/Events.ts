import type { CollectionConfig } from 'payload'

import { fieldRequires, publishedOrContentStaff, requirePermission } from '../../access/permissions'
import { enforcePublishPermission } from '../../hooks/enforcePublishPermission'
import { legacyIdentityWriteOnce } from '../../hooks/pathHooks'
import { pathField } from '../../fields/path'
import { artistField, organizationField, priceFields, scheduleField, venueField } from './fields'
import { deleteSubmittedImage, eventBoundsBeforeChange, eventPathBeforeChange, eventReviewBeforeChange, fromForm, revalidateEvent, revalidateEventDelete } from './hooks'
import { legacyBox } from '../../fields/legacy'

/**
 * A community-calendar event: something happening in the region that WUWF lists as a service (not WUWF's own journalism, so
 * it carries no underwriting line). Drafts are private; a published event is public at its address. Staff create them here,
 * the 1,474 from Grove arrive through the importer at Grove's own addresses, and the public submits through the form, which
 * saves a DRAFT with the sender's details. There is no review status: a publisher publishes a sent-in draft or deletes it (to
 * the trash), and the event records who first published it and when. What is waiting is the drafts that came from the form.
 * Everything about who sent an event (their contact details, the advisory checks, the picture that came with it) is readable by
 * staff only, by field access, so it can never reach a public page or the public API.
 */
export const Events: CollectionConfig = {
  slug: 'events',
  labels: { singular: 'Event', plural: 'Events' },
  access: {
    read: publishedOrContentStaff,
    create: requirePermission('content.write'),
    update: requirePermission('content.write'),
    delete: requirePermission('content.publish'),
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'firstDate', '_status', 'publishedBy'],
    listSearchableFields: ['title', 'venue.name', 'organization.name'],
    description: 'Events on the community calendar. Those sent in through the public form arrive as drafts: publish one to put it on the calendar, or delete it.',
    // How many sent-in drafts are waiting, as a link to them (the sidebar's Community calendar link carries the same count).
    components: { beforeListTable: ['@/components/admin/PendingEvents#PendingEvents'] },
  },
  defaultSort: '-firstDate',
  fields: [
    {
      // What came with a submission, first, because it is what a publisher reads before deciding. Staff only, by field access.
      type: 'collapsible',
      label: 'Sent in through the public form',
      admin: { condition: (data) => fromForm(data), description: 'Publish it when it is ready, or delete it. To ask the sender something, write to them, then edit the event.' },
      fields: [
        {
          name: 'review',
          type: 'group',
          label: false,
          access: { read: fieldRequires('content.write') },
          fields: [
            { name: 'concerns', type: 'textarea', label: 'Check before publishing', access: { read: fieldRequires('content.write') }, admin: { readOnly: true, description: 'From the station\'s guidelines. Advisory; worked out again on every save.' } },
          ],
        },
        {
          name: 'submitter',
          type: 'group',
          label: 'Who sent it',
          access: { read: fieldRequires('content.write') },
          admin: { description: 'For questions about the event only. Never shown on the site or in the public API.' },
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'name', type: 'text', access: { read: fieldRequires('content.write') } },
                { name: 'email', type: 'email', access: { read: fieldRequires('content.write') } },
                { name: 'role', type: 'select', access: { read: fieldRequires('content.write') }, options: [{ label: 'A listener', value: 'listener' }, { label: 'A venue', value: 'venue' }, { label: 'An artist', value: 'artist' }, { label: 'A promoter', value: 'promoter' }] },
              ],
            },
          ],
        },
        {
          name: 'submittedImage',
          type: 'upload',
          relationTo: 'event-submission-images',
          label: 'Picture they sent',
          access: { read: fieldRequires('content.write') },
          admin: { description: 'Private. To use it, add it to the media library with alt text and choose it as the event\'s picture below.' },
        },
      ],
    },
    { name: 'title', type: 'text', required: true, index: true },
    { name: 'teaser', type: 'textarea', maxLength: 300, admin: { description: 'One or two sentences for the calendar list. Made from the description when empty.' } },
    { name: 'description', type: 'richText' },
    { name: 'categories', type: 'relationship', relationTo: 'event-categories', hasMany: true, index: true },
    scheduleField,
    venueField(false),
    organizationField,
    artistField,
    ...priceFields,
    {
      name: 'image',
      type: 'upload',
      relationTo: 'media',
      admin: { description: 'Optional. Give it alt text in the media library.' },
    },
    pathField,
    {
      name: 'publishedBy',
      type: 'relationship',
      relationTo: 'users',
      access: { read: fieldRequires('content.write') },
      admin: { position: 'sidebar', readOnly: true, description: 'Who first published it. Set when a person publishes; never changed after.' },
    },
    {
      name: 'publishedAt',
      type: 'date',
      label: 'Published on',
      access: { read: fieldRequires('content.write') },
      admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'firstDate',
      type: 'text',
      index: true,
      admin: { position: 'sidebar', readOnly: true, description: 'Set from "When". The calendar lists an event until its last date has passed.' },
    },
    { name: 'lastDate', type: 'text', index: true, admin: { position: 'sidebar', readOnly: true } },
    {
      name: 'submissionId',
      type: 'text',
      index: true,
      access: { read: fieldRequires('content.write'), update: () => false },
      admin: { position: 'sidebar', readOnly: true, description: 'The submission this event was made from, if it came through the public form.' },
    },
    legacyBox([
        { name: 'legacyPath', type: 'text', unique: true, index: true, admin: { description: 'The Grove path this came from. Set by the migration and then fixed.' } },
        { name: 'groveId', type: 'text', unique: true, index: true, admin: { description: 'Grove\'s contentId. Set by the migration and then fixed; a re-run matches on it.' } },
        { name: 'modifiedAt', type: 'date' },
        { name: 'needsAttention', type: 'checkbox', defaultValue: false, admin: { description: 'The migration could not read something on this page. See the notes, fix it, then clear this.' } },
        { name: 'notes', type: 'textarea', admin: { description: 'What the migration noted about this page.' } },
      ], 'Set by the migration. Leave empty for new events.'),
  ],
  hooks: {
    beforeChange: [enforcePublishPermission, eventBoundsBeforeChange, legacyIdentityWriteOnce, eventPathBeforeChange, eventReviewBeforeChange],
    afterChange: [revalidateEvent],
    afterDelete: [revalidateEventDelete, deleteSubmittedImage],
  },
  versions: { drafts: { autosave: false }, maxPerDoc: 10 },
  // Deleting an event moves it to the trash (restorable); deleting it from the trash removes it and the picture sent with it.
  trash: true,
}
