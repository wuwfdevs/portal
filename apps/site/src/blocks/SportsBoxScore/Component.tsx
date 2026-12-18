import React from 'react'

import type { SportsBoxScoreBlock as Props } from '@/payload-types'

export const SportsBoxScoreBlock: React.FC<Props> = async ({ game }) => {
  const id = typeof game === 'object' && game !== null ? game.id : game
  if (id === undefined || id === null) return null
  const [{ loadGame }, { BoxScoreTables }] = await Promise.all([import('@/lib/sports/load'), import('@/components/Sports/BoxScore')])
  const view = await loadGame(id)
  return view && view.boxScore.length > 0 ? <div className="col-start-2 my-6"><BoxScoreTables game={view} /></div> : null
}
