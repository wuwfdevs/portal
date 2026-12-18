import type { Block } from 'payload'

/** A game's scoreboard inside a story: the teams, the score as it stands, and a link to the game center. It reads the game, so it never goes stale. */
export const SportsGameBand: Block = {
  slug: 'sportsGameBand',
  interfaceName: 'SportsGameBandBlock',
  labels: { singular: 'Game band (sports)', plural: 'Game bands (sports)' },
  fields: [{ name: 'game', type: 'relationship', relationTo: 'games', required: true, admin: { description: 'The game, meet or match. The band shows its score and status as they stand.' } }],
}
