import type { Block } from 'payload'

/** A program's conference standings inside a story. Shows the newest table for the team, with West Florida's row marked. */
export const SportsStandings: Block = {
  slug: 'sportsStandings',
  interfaceName: 'SportsStandingsBlock',
  labels: { singular: 'Standings (sports)', plural: 'Standings (sports)' },
  fields: [{ name: 'team', type: 'relationship', relationTo: 'teams', required: true, admin: { description: 'The program whose conference standings to show.' } }],
}
