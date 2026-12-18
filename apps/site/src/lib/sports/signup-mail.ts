import { dayLabel, resultLine, timeLabel, titleOf, versus, placeOf, mediaChips, type GameView } from './view'
import type { StoryView } from './load'
import type { Mail } from '@/lib/email/mailer'
import type { SignupKind, SignupRow } from './signups'

const confirmUrl = (site: string, token: string) => `${site}/sports/email/confirm?t=${token}`
export const unsubscribeUrl = (site: string, token: string) => `${site}/sports/email/unsubscribe?t=${token}`

const FOOT = (site: string, token: string) =>
  `\n--\nWUWF Sports reports on UWF athletics independently of the university. To stop these emails: ${unsubscribeUrl(site, token)}\n`

const what: Record<SignupKind, (teamName?: string, game?: GameView) => string> = {
  newsletter: () => 'the Friday email of the week in Argonaut sports',
  reminder: (_t, g) => `one reminder shortly before ${g ? titleOf(g) : 'the game'} starts`,
  alerts: (t) => `a game-day email whenever ${t ?? 'the team'} plays`,
}

/** The message that asks the reader to confirm. Nothing else is sent until they do. */
export function confirmMail(site: string, s: Pick<SignupRow, 'kind' | 'email' | 'token'>, ctx: { teamName?: string; game?: GameView } = {}): Mail {
  return {
    to: s.email,
    subject: 'Confirm your WUWF Sports email',
    text: `Someone asked WUWF Sports to send this address ${what[s.kind](ctx.teamName, ctx.game)}.\n\nTo confirm, open: ${confirmUrl(site, s.token)}\n\nIf this was not you, ignore this message and nothing will be sent.${FOOT(site, s.token)}`,
  }
}

export function reminderMail(site: string, s: SignupRow, game: GameView): Mail {
  const lines = [`${titleOf(game)} starts at ${timeLabel(game)}.`, [placeOf(game), ...mediaChips(game)].filter(Boolean).join(' · '), `Game center: ${site}/sports/games/${game.id}`].filter(Boolean)
  return { to: s.email, subject: `Starting soon: ${titleOf(game)}`, text: lines.join('\n') + FOOT(site, s.token) }
}

export function alertMail(site: string, s: SignupRow, games: GameView[], now: Date): Mail {
  const lines = games.map((g) => `${titleOf(g)}, ${dayLabel(g.startsAt)} ${timeLabel(g)}${placeOf(g) ? `, ${placeOf(g)}` : ''}${mediaChips(g).length ? `. ${mediaChips(g).join(', ')}` : ''}\n${site}/sports/games/${g.id}`)
  void now
  return { to: s.email, subject: `Game day: ${games[0]?.teamName ?? 'WUWF Sports'}`, text: lines.join('\n\n') + FOOT(site, s.token) }
}

export function digestMail(site: string, s: SignupRow, input: { results: GameView[]; coming: GameView[]; stories: StoryView[] }): Mail {
  const part = (title: string, items: string[]) => (items.length ? `${title}\n${items.join('\n')}\n` : '')
  const text = [
    part('This week', input.stories.map((x) => `${x.title}\n${site}${x.href}`)),
    part('Results', input.results.map((g) => `${g.teamName}: ${resultLine(g) ?? 'Final'} ${versus(g)}`)),
    part('Next week', input.coming.map((g) => `${dayLabel(g.startsAt)} ${timeLabel(g)}  ${titleOf(g)}`)),
  ].filter(Boolean).join('\n')
  return { to: s.email, subject: 'The week in Argonaut sports', text: (text || 'A quiet week. The schedule is at ' + site + '/sports') + FOOT(site, s.token) }
}
