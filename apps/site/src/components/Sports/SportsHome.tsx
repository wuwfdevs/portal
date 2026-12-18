import Link from 'next/link'
import React from 'react'

import { Button, SectionHeading } from '@/components/Kit'
import { ClipRail } from '@/components/Video/ClipRail'
import type { ClipView } from '@/lib/video/load'
import type { StoryView, TeamView } from '@/lib/sports/load'
import { recordText } from '@/lib/sports/load'
import { dayLabel, pickFeature, placeOf, resultLine, stateOfGame, timeLabel, titleOf, type GameView } from '@/lib/sports/view'

import { ScoreStrip, type StripItem } from './ScoreStrip'
import { Badge, Chips, GameRow, StoryPicture, SupportStrip, gameHref, teamHref } from './parts'

function LeadStory({ lead, briefing }: { lead: StoryView; briefing: StoryView[] }) {
  return (
    <section aria-labelledby="lead-h" className="flex flex-col gap-6">
      <article className="flex flex-col gap-2">
        <Link href={lead.href}><StoryPicture className="w-full md:max-w-[40rem]" image={lead.image} /></Link>
        <span className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">Latest from WUWF&apos;s newsroom</span>
        <h2 className="m-0 font-serif text-3xl font-semibold leading-tight md:text-[2.25rem]" id="lead-h">
          <Link className="text-ink hover:no-underline" href={lead.href}>{lead.title}</Link>
        </h2>
        {lead.dek && <p className="m-0 text-lg text-ink-2">{lead.dek}</p>}
        <Button href={lead.href} size="md" variant="outline">Read the story</Button>
      </article>
      {briefing.length > 0 && (
        <div className="flex flex-col gap-1">
          <h3 className="m-0 font-serif text-[1.375rem] font-semibold text-ink"><span className="mark [--mk:var(--color-wuwf-blue-100)]">The Briefing</span></h3>
          <ol className="m-0 list-none p-0">
            {briefing.map((s, i) => (
              <li className="flex gap-4 border-t border-rule py-4" key={s.id}>
                <span aria-hidden="true" className="font-sans text-xl font-bold tabular-nums text-wuwf-blue-700">{i + 1}</span>
                <Link className="flex flex-1 gap-4 text-ink hover:no-underline" href={s.href}>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-serif text-lg font-semibold leading-snug">{s.title}</span>
                    {s.dek && <span className="text-[0.9375rem] text-ink-2">{s.dek}</span>}
                  </span>
                  <StoryPicture className="w-24 sm:w-32" image={s.image} />
                </Link>
              </li>
            ))}
          </ol>
          <p className="m-0 text-[0.8125rem] text-ink-3">Reported by WUWF&apos;s newsroom, independent of UWF Athletics.</p>
        </div>
      )}
    </section>
  )
}

const wrap = 'container flex flex-col gap-10'

/** The scoreboard under the page title: the live or just-finished game, or tonight's, in the one place a reader looks first. */
function Band({ game, now }: { game: GameView; now: Date }) {
  const state = stateOfGame(game, now)
  const showScore = (state.kind === 'live' || state.kind === 'final') && game.uwfScore !== null && game.opponentScore !== null
  return (
    <section aria-label={showScore ? 'Latest game' : 'Next game'} className="bg-surface-dark text-surface">
      <div className="container flex flex-wrap items-center gap-x-10 gap-y-5 py-6">
        <div className="flex flex-col gap-1.5">
          <span className="flex items-center gap-2.5">
            <Badge game={game} now={now} onDark />
            <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-surface-dark-text">{game.teamName}</span>
          </span>
          <span className="font-serif text-[1.75rem] font-bold leading-tight">
            {showScore ? (
              <>
                West Florida <span className="font-sans tabular-nums text-wuwf-lime">{game.uwfScore}</span>
                <span className="px-2 text-surface-dark-text">–</span>
                <span className="font-sans tabular-nums">{game.opponentScore}</span> {game.opponent}
              </>
            ) : (
              titleOf(game)
            )}
          </span>
          <span className="text-[0.9375rem] text-surface-dark-text">{[dayLabel(game.startsAt), timeLabel(game), placeOf(game)].filter(Boolean).join(' · ')}</span>
        </div>
        <div className="flex-1 basis-72">
          <Chips game={game} onDark />
        </div>
        <Button href={gameHref(game)} size="lg" variant="onDark">
          Game center
        </Button>
      </div>
    </section>
  )
}

/** The strip's items: a finished game's result, a live one's "Live", an upcoming one's day and time. */
function stripItems(games: GameView[], now: Date): StripItem[] {
  return games.map((g) => {
    const state = stateOfGame(g, now)
    const result = resultLine(g)
    return {
      id: g.id, teamSlug: g.teamSlug, href: gameHref(g), live: state.kind === 'live',
      when: state.kind === 'live' ? 'Live' : state.kind === 'final' ? 'Final' : `${dayLabel(g.startsAt)} ${timeLabel(g)}`,
      line: state.kind === 'final' && result ? `${g.teamName} ${result}` : titleOf(g),
    }
  })
}

export function SportsHome({ teams, games, stories, clips, now, followed }: { teams: TeamView[]; games: GameView[]; stories: StoryView[]; clips: ClipView[]; now: Date; followed: string[] | null }) {
  const { featured, upcoming, recent } = pickFeature(games, now)
  const next = upcoming.filter((g) => g.id !== featured?.id).slice(0, 6)
  const results = recent.filter((g) => g.id !== featured?.id).slice(0, 6)
  const stripGames = [...recent.slice(0, 2).reverse(), ...upcoming.slice(0, 3)]
  const byTeam = new Map<number, GameView[]>()
  for (const g of games) byTeam.set(g.teamId, [...(byTeam.get(g.teamId) ?? []), g])
  const nextOf = (id: number): GameView | undefined => upcoming.find((g) => g.teamId === id)
  const teamOfGame = new Map(games.map((g) => [g.id, g.teamId]))
  const latestStory = (teamId: number): StoryView | undefined => stories.find((s) => (s.teamId ?? (s.gameId ? teamOfGame.get(s.gameId) : undefined)) === teamId)
  const [lead, ...briefing] = stories

  return (
    <div className="pb-16">
      <header className="container flex flex-col gap-2 pb-6 pt-8">
        <span className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">WUWF Sports</span>
        <h1 className="m-0 font-serif text-4xl font-semibold leading-tight text-ink md:text-5xl">Argonaut athletics, reported independently</h1>
        <p className="m-0 max-w-[44rem] text-lg text-ink-2">Scores, schedules and coverage of UWF&apos;s programs from WUWF&apos;s newsroom. Official broadcasts are carried by the university and the conference, and are labeled as theirs.</p>
      </header>
      <ScoreStrip followed={followed} items={stripItems(stripGames, now)} />
      {featured && <Band game={featured} now={now} />}

      <main className={`${wrap} pt-10`}>
        <div className={`grid gap-x-12 gap-y-10 ${stories.length > 0 ? 'md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]' : ''}`}>
          {lead && <LeadStory briefing={briefing.slice(0, 4)} lead={lead} />}
          <section aria-labelledby="next-h" className="flex flex-col gap-3">
            <SectionHeading as="h2" id="next-h" mark="blue" size="md">
              {featured && stateOfGame(featured, now).kind === 'live' ? 'Also coming up' : 'Next up'}
            </SectionHeading>
            {next.length === 0 ? <p className="m-0 text-ink-3">No games are scheduled right now.</p> : next.map((g) => <GameRow game={g} key={g.id} now={now} />)}
          </section>
        </div>

        {results.length > 0 && (
          <section aria-labelledby="results-h" className="flex flex-col gap-3">
            <SectionHeading as="h2" id="results-h" mark="blue" size="md">
              Recent results
            </SectionHeading>
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(20rem,100%),1fr))]">
              {results.map((g) => (
                <GameRow game={g} key={g.id} now={now} />
              ))}
            </div>
          </section>
        )}

        {clips.length > 0 && (
          <section aria-labelledby="watch-h" className="-mx-4 flex flex-col gap-4 bg-surface-dark px-4 py-8 text-surface sm:mx-0 sm:rounded-lg sm:px-8 [--tone-muted:var(--color-surface-dark-text)]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="m-0 font-serif text-[1.625rem] font-semibold" id="watch-h">Watch &amp; listen</h2>
              <Link className="text-[0.9375rem] font-bold text-wuwf-lime" href="/sports/watch">All sports video and audio</Link>
            </div>
            <ClipRail clips={clips.slice(0, 8)} label="Latest sports video" toned />
          </section>
        )}

        <section aria-labelledby="programs-h" className="flex scroll-mt-24 flex-col gap-3" id="programs">
          <SectionHeading as="h2" id="programs-h" mark="blue" size="md">
            Every program
          </SectionHeading>
          <p className="m-0 text-[0.9375rem] text-ink-2">
            <Link className="font-bold" href="/account">Follow teams</Link> to keep them at the top of your scores. Game alerts are not available yet.
          </p>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(17.5rem,100%),1fr))]">
            {teams.map((t) => {
              const mine = byTeam.get(t.id) ?? []
              const rec = recordText(mine)
              const n = nextOf(t.id)
              return (
                <Link className="flex flex-col gap-1.5 rounded-lg border border-rule px-5 py-4 text-ink hover:bg-surface-2 hover:no-underline" href={teamHref(t.slug)} key={t.id}>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-lg font-bold uppercase tracking-wide">{t.name}</span>
                    <span className="text-[0.8125rem] text-ink-3">{t.kind === 'contest' && rec.played > 0 ? rec.text : null}</span>
                  </span>
                  {latestStory(t.id) && <span className="font-serif text-base font-semibold leading-snug">{latestStory(t.id)?.title}</span>}
                  <span className="text-[0.8125rem] text-ink-3">{n ? `Next: ${dayLabel(n.startsAt)} · ${titleOf(n).replace(`${t.name} `, '')}` : 'No games scheduled'}</span>
                </Link>
              )
            })}
          </div>
        </section>
        <SupportStrip />
      </main>
    </div>
  )
}

