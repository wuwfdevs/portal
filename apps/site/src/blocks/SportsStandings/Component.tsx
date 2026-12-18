import React from 'react'

import type { SportsStandingsBlock as Props } from '@/payload-types'

export const SportsStandingsBlock: React.FC<Props> = async ({ team }) => {
  const id = typeof team === 'object' && team !== null ? team.id : team
  if (id === undefined || id === null) return null
  const [{ loadStandings }, { StandingsTable }] = await Promise.all([import('@/lib/sports/load'), import('@/components/Sports/Standings')])
  const view = await loadStandings(id)
  return view ? <div className="col-start-2 my-6"><StandingsTable standings={view} /></div> : null
}
