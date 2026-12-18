import React from 'react'

import type { SportsGameBandBlock as Props } from '@/payload-types'

/** The loader is imported when the block draws, not at the top of the file: this component is reachable from the Payload config. */
export const SportsGameBandBlock: React.FC<Props> = async ({ game }) => {
  const id = typeof game === 'object' && game !== null ? game.id : game
  if (id === undefined || id === null) return null
  const [{ loadGame }, { GameBandCompact }] = await Promise.all([import('@/lib/sports/load'), import('@/components/Sports/GameBand')])
  const view = await loadGame(id)
  return view ? <GameBandCompact game={view} now={new Date()} /> : null
}
