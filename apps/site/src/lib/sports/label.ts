/** The one-line name of a game, used as the record's title in the admin and in link text: "Women's Basketball vs Queens, Jan 9, 2027". Station time. */

const TZ = 'America/Chicago'

export interface LabelGame {
  opponent: string
  homeAway?: 'home' | 'away' | 'neutral' | null
  startsAt: Date | string | number
  eventName?: string | null
}

const dateFmt = new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'short', day: 'numeric', year: 'numeric' })

export function gameLabel(teamName: string, game: LabelGame): string {
  const t = game.startsAt instanceof Date ? game.startsAt : new Date(game.startsAt)
  const when = Number.isNaN(t.getTime()) ? 'date to be set' : dateFmt.format(t)
  const joiner = game.homeAway === 'away' ? 'at' : 'vs'
  const who = game.opponent.trim() || (game.eventName ?? '').trim() || 'opponent to be set'
  return `${teamName} ${joiner} ${who}, ${when}`
}
