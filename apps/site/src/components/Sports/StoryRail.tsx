import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/Kit'
import { loadGames, loadStories, loadTeams, recordText } from '@/lib/sports/load'
import { dayLabel, mediaChips, placeOf, stateOfGame, timeLabel, titleOf, versus } from '@/lib/sports/view'

import { SignupForm } from './SignupForm'
import { gameHref, teamHref } from './parts'

/**
 * The rail beside a sports story (board "Sports article"): the program and the game it covers, the record, the next game, the way to follow the team, more from the
 * same game and the Friday email. It reads no request data (story pages are cached), so "follow" links to the team page where the button lives. Draws nothing for a story with no team or game.
 */
export async function StoryRail({ teamId, gameId, storyId }: { teamId: number | null; gameId: number | null; storyId: number }) {
  const [teams, allGames] = await Promise.all([loadTeams(), loadGames('all')])
  const game = gameId ? allGames.find((g) => g.id === gameId) ?? null : null
  const team = teams.find((t) => t.id === (teamId ?? game?.teamId))
  if (!team) return null
  const mine = allGames.filter((g) => g.teamId === team.id)
  const now = new Date()
  const next = mine.find((g) => stateOfGame(g, now).kind === 'upcoming')
  const rec = recordText(mine)
  const more = game ? (await loadStories({ game: game.id, limit: 5 })).filter((s) => s.id !== storyId).slice(0, 3) : []
  return (
    <aside aria-label={`${team.name}`} className="flex flex-col gap-6 text-ink">
      <section className="flex flex-col gap-1 rounded-lg border border-rule-strong p-5">
        <Link className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-blue-700" href={teamHref(team.slug)}>{team.name}</Link>
        {game && <Link className="font-serif text-xl font-semibold leading-snug text-ink" href={gameHref(game)}>West Florida {versus(game)}, {dayLabel(game.startsAt)}</Link>}
        {[team.conference, team.kind === 'contest' && rec.played > 0 ? rec.text : null].filter(Boolean).length > 0 && <span className="text-[0.9375rem] text-ink-2">{[team.conference, team.kind === 'contest' && rec.played > 0 ? rec.text : null].filter(Boolean).join(' · ')}</span>}
        {next && (
          <div className="mt-3 flex flex-col gap-0.5 border-t border-rule pt-3">
            <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-ink-3">Next game</span>
            <Link className="font-bold text-ink" href={gameHref(next)}>{dayLabel(next.startsAt)} {timeLabel(next)} {titleOf(next).replace(`${team.name} `, '')}</Link>
            {(mediaChips(next).length > 0 || placeOf(next)) && <span className="text-[0.8125rem] text-ink-3">{[placeOf(next), ...mediaChips(next)].filter(Boolean).join(' · ')}</span>}
          </div>
        )}
        <div className="mt-3"><Button href={teamHref(team.slug)} variant="outline">Follow this team</Button></div>
      </section>
      {more.length > 0 && (
        <section aria-labelledby="mfg-h" className="flex flex-col gap-1">
          <h2 className="m-0 font-serif text-xl font-semibold" id="mfg-h">More from this game</h2>
          <ul className="m-0 list-none p-0">
            {more.map((s) => <li className="border-t border-rule py-3" key={s.id}><Link className="font-bold leading-snug text-ink" href={s.href}>{s.title}</Link></li>)}
          </ul>
        </section>
      )}
      <section aria-label="WUWF Sports email" className="flex flex-col gap-2 rounded-lg bg-surface-2 p-5">
        <h2 className="m-0 font-serif text-lg font-semibold">The week in Argonaut sports, every Friday</h2>
        <SignupForm button="Sign up" kind="newsletter" label="Email address" note="We email once to confirm. Stop any time." />
      </section>
    </aside>
  )
}
