import type { Field } from 'payload'

import { fieldRequires } from '../access/permissions'

/**
 * A story's share with public radio through NPR's Content Distribution Service (`CDS-DISTRIBUTION.md`, section 4), in newsroom words. Only
 * WUWF's own stories show it. The defaults (on for original reporting; off for a partner's story, a members-only story and a live blog) are
 * set once, when the story is first saved, by `distributionDefaults`; after that they are the editor's.
 *
 * What the sending job did is in `cds-deliveries` (`collections/Network/CdsDeliveries.ts`), shown here through a join.
 */

const systemOnly = { create: () => false, update: () => false }

/** The share settings. The story puts them in its "Share with public radio" sidebar box, whose header says On or Off, so the group has no label of its own. */
export const distributionGroup: Field = {
  name: 'distribution',
  type: 'group',
  label: false,
  admin: {
    condition: (data) => (data?.source ?? 'wuwf') === 'wuwf',
    description: 'Other public radio stations and NPR find WUWF\'s stories through NPR\'s network. Nothing is sent until the station turns sharing on.',
  },
  fields: [
    {
      name: 'share',
      type: 'checkbox',
      label: 'Share with public radio',
      admin: { description: 'Other stations and NPR can find and republish this story, credited to WUWF with a link back. Turning it off later takes it down.' },
    },
    {
      name: 'offerToNprApps',
      type: 'checkbox',
      label: 'Offer to the NPR app and NPR.org',
      admin: {
        condition: (_, sibling) => Boolean(sibling?.share),
        description:
          'Local headlines on NPR.org and in the NPR app for 72 hours, and the app\'s listening mix for a week when the story has audio. NPR shows it only if it has a teaser of 170 characters or less, a lead picture with wide and square crops, and at least 200 words.',
      },
    },
    {
      name: 'featureInNprApps',
      type: 'checkbox',
      label: 'Feature in the NPR app',
      access: { update: fieldRequires('content.publish'), create: fieldRequires('content.publish') },
      admin: { condition: (_, sibling) => Boolean(sibling?.share && sibling?.offerToNprApps), description: 'Asks NPR to give it priority among local stories. Publishers only.' },
    },
    {
      name: 'recommendUntil',
      type: 'date',
      label: 'Recommend until',
      admin: {
        condition: (_, sibling) => Boolean(sibling?.share),
        date: { pickerAppearance: 'dayAndTime' },
        description: 'When NPR should stop offering it to listeners. Empty means a week after it was published.',
      },
    },
    {
      // What NPR will do with the story: its placements' conditions, what travels as a link back, and the last delivery. Stores nothing.
      name: 'nprChecklist',
      type: 'ui',
      admin: {
        condition: (_, sibling) => Boolean(sibling?.share),
        components: { Field: '@/components/admin/NprChecklist#NprChecklist' },
      },
    },
    {
      name: 'appeal',
      type: 'checkbox',
      label: 'Appeal or announcement',
      admin: { description: 'A fundraising appeal or a station announcement, not reporting. It is never shared, whatever the box above says.' },
    },
  ],
}

/** The rest: when a reader-visible change was last made, and what the sending job did. */
export const distributionRest: Field[] = [
  {
    name: 'editorialModifiedAt',
    type: 'date',
    label: 'Last changed for readers',
    access: systemOnly,
    admin: {
      position: 'sidebar',
      readOnly: true,
      date: { pickerAppearance: 'dayAndTime' },
      description: 'When something a reader sees last changed (headline, dek, body, lead media, audio, byline). Other saves leave it alone.',
    },
  },
  {
    // What the sending job last did, kept in its own collection so the job never saves a story (a system save over an editor's draft would
    // publish over it). Read-only here.
    name: 'nprNetwork',
    type: 'join',
    label: 'NPR network',
    collection: 'cds-deliveries',
    on: 'post',
    admin: { defaultColumns: ['status', 'documentId', 'lastSentAt', 'message'], allowCreate: false, condition: (data) => (data?.source ?? 'wuwf') === 'wuwf' },
  },
]

/** The fields whose change a reader sees. A save that changes none of them leaves `editorialModifiedAt` alone. */
export const READER_FIELDS = ['title', 'dek', 'content', 'featuredMedia', 'featuredAudio', 'contributors'] as const

export const distributionFields: Field[] = [distributionGroup, ...distributionRest]
