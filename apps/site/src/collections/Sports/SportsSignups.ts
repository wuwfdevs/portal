import type { CollectionConfig } from 'payload'

import { requirePermission } from '../../access/permissions'
import { SIGNUP_KINDS } from '@/lib/sports/signups'

/**
 * A reader's email signup for Sports: the Friday digest, a reminder before one game, or game-day alerts for one team. The site's own sender (`lib/email/mailer`)
 * writes and reads these through the Local API with system access; the public REST and GraphQL APIs can neither read nor write them (an address is personal data).
 * Staff with membership access can see and remove them. Never linked to an account or a donor record on an email match.
 */
export const SportsSignups: CollectionConfig = {
  slug: 'sports-signups',
  labels: { singular: 'Sports email signup', plural: 'Sports email signups' },
  access: {
    read: requirePermission('membership.manage'),
    create: () => false,
    update: () => false,
    delete: requirePermission('membership.manage'),
  },
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'kind', 'team', 'game', 'confirmedAt', 'unsubscribedAt'],
    description: 'Email signups from the Sports pages: the Friday digest, a game reminder, or a team\'s game-day alert. Each confirms by link before anything is sent, and each message carries a link that ends it.',
  },
  fields: [
    { name: 'email', type: 'email', required: true, index: true },
    { name: 'kind', type: 'select', required: true, index: true, options: SIGNUP_KINDS.map((k) => ({ label: k, value: k })) },
    { name: 'team', type: 'relationship', relationTo: 'teams', admin: { description: 'For game-day alerts.' } },
    { name: 'game', type: 'relationship', relationTo: 'games', admin: { description: 'For a game reminder.' } },
    { name: 'token', type: 'text', required: true, unique: true, index: true, admin: { readOnly: true, description: 'Confirms and ends the signup. Never shown to readers other than in their own emails.' } },
    { name: 'confirmedAt', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'unsubscribedAt', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' } } },
    { name: 'lastSentAt', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' }, description: 'When the last message went out.' } },
  ],
}
