import type { CollectionConfig } from 'payload'

import { requirePermission } from '../../access/permissions'
import { revalidateSports, revalidateSportsDelete } from './hooks'

/**
 * One line of the desk's live coverage of a game ("Live from press row"): the game clock, a short headline and the text, posted as the game goes. Newest first on the game
 * center. This is WUWF's own reporting, typed by the desk; nothing here comes from the athletics site. Public data, no drafts (a live post is either up or deleted).
 */
export const GameUpdates: CollectionConfig = {
  slug: 'game-updates',
  labels: { singular: 'Live update', plural: 'Live updates' },
  access: {
    read: () => true,
    create: requirePermission('content.write'),
    update: requirePermission('content.write'),
    delete: requirePermission('content.write'),
  },
  admin: {
    useAsTitle: 'headline',
    defaultColumns: ['headline', 'game', 'clock', 'postedAt'],
    description: 'A line of live coverage for a game, posted from press row. Shows newest first on the game center.',
  },
  defaultSort: '-postedAt',
  hooks: { afterChange: [revalidateSports], afterDelete: [revalidateSportsDelete] },
  fields: [
    { name: 'game', type: 'relationship', relationTo: 'games', required: true, index: true },
    { name: 'clock', type: 'text', admin: { description: 'Where the game is: "2nd · 7:42", "Top 6th", "Heat 3". Optional.' } },
    { name: 'headline', type: 'text', required: true, maxLength: 140 },
    { name: 'text', type: 'textarea', admin: { rows: 3, description: 'What happened, in a sentence or two. Optional.' } },
    { name: 'author', type: 'text', admin: { description: 'Who posted it: "Dante Whitfield". Optional.' } },
    { name: 'postedAt', type: 'date', required: true, index: true, defaultValue: () => new Date().toISOString(), admin: { position: 'sidebar', date: { pickerAppearance: 'dayAndTime' } } },
  ],
}
