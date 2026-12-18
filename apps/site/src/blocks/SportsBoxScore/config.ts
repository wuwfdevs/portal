import type { Block } from 'payload'

/** A game's box score tables inside a story. Shows nothing until the game has a box score. */
export const SportsBoxScore: Block = {
  slug: 'sportsBoxScore',
  interfaceName: 'SportsBoxScoreBlock',
  labels: { singular: 'Box score (sports)', plural: 'Box scores (sports)' },
  fields: [{ name: 'game', type: 'relationship', relationTo: 'games', required: true, admin: { description: 'The game whose box score to show.' } }],
}
