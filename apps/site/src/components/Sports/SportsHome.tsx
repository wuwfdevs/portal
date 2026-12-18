import Link from 'next/link'
import React from 'react'

import { Button, SectionHeading } from '@/components/Kit'
import { PlayAudioButton } from '@/components/ListenLive/PlayAudioButton'
import { formatDuration } from '@/lib/format'
import type { ClipView } from '@/lib/video/load'
import type { StoryView, TeamView } from '@/lib/sports/load'
import { recordText } from '@/lib/sports/load'
import { dayLabel, isToday, pickFeature, placeOf, resultLine, stateOfGame, timeLabel, titleOf, type GameView } from '@/lib/sports/view'

import { ScoreStrip, type StripItem } from './ScoreStrip'
import { SignupForm } from './SignupForm'
import { Badge, Chips, GameRow, StoryPicture, SupportStrip, gameHref, teamHref } from './parts'

function LeadStory({ lead, briefing, sport }: { lead: StoryView; briefing: StoryView[]; sport: string | null }) {
  return (
    <section aria-labelledby="lead-h" className="flex flex-col gap-6">
      <article className="flex flex-col gap-2">
        <Link href={lead.href}><StoryPicture className="w-full md:max-w-[40rem]" image={lead.image} /></Link>
        <span className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">{sport ?? 'WUWF Sports'}</span>
        <h1 className="m-0 font-serif text-3xl font-semibold leading-tight md:text-[2.25rem]" id="lead-h">
          <Link className="text-ink hover:no-underline" href={lead.href}>{lead.title}</Link>
        </h1>
        {lead.byline && <span className="text-[0.8125rem] text-ink-3">By {lead.byline}</span>}
        {lead.dek && <p className="m-0 text-lg text-ink-2">{lead.dek}</p>}
        <div className="flex flex-wrap items-center gap-3">
          {lead.track && <PlayAudioButton track={lead.track} />}
          <Button href={lead.href} size="md" variant="outline">Read the story</Button>
        </div>
      </article>
      {briefing.length > 0 && (
        <div className="flex flex-col gap-1">
          <h2 className="m-0 font-serif text-[1.375rem] font-semibold text-ink"><span className="mark [--mk:var(--color-wuwf-blue-100)]">The Briefing</span></h2>
          <ol className="m-0 list-none p-0">
            {briefing.map((s, i) => (
              <li className="flex gap-4 border-t border-rule py-4" key={s.id}>
                <span aria-hidden="true" className="font-sans text-xl font-bold tabular-nums text-wuwf-blue-700">{i + 1}</span>
                <Link className="flex flex-1 gap-4 text-ink hover:no-underline" href={s.href}>
                  <span className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="font-serif text-lg font-semibold leading-snug">{s.title}</span>
                    {s.byline && <span className="text-[0.8125rem] text-ink-3">{s.byline}</span>}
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
function Band({ game, now, preview }: { game: GameView; now: Date; preview: StoryView | undefined }) {
  const state = stateOfGame(game, now)
  const tonight = state.kind === 'upcoming'
  const showScore = (state.kind === 'live' || state.kind === 'final') && game.uwfScore !== null && game.opponentScore !== null
  return (
    <section aria-label={showScore ? 'Latest game' : 'Next game'} className="bg-surface-dark text-surface">
      <div className="container flex flex-wrap items-center gap-x-10 gap-y-5 py-6">
        <div className="flex flex-col gap-1.5">
          <span className="flex items-center gap-2.5">
            {tonight ? <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-wuwf-lime">{isToday(game, now) ? 'Tonight' : dayLabel(game.startsAt)} · {game.teamName}</span> : (<><Badge game={game} now={now} onDark /><span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-surface-dark-text">{game.teamName}</span></>)}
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
        <div className="flex flex-wrap items-center gap-3">
          {tonight && preview && <Button href={preview.href} size="lg" variant="onDark">Read the preview</Button>}
          <Button href={gameHref(game)} size="lg" variant={tonight && preview ? 'outlineOnDark' : 'onDark'}>Game center</Button>
        </div>
      </div>
      {tonight && (
        <div className="container pb-6">
          <SignupForm button="Remind me" game={game.id} kind="reminder" label="Email me 15 minutes before it starts" note="We email you once to confirm, then once before this game. Nothing else." onDark />
        </div>
      )}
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

export function SportsHome({ teams, games, stories, transition, clips, now, followed, sponsorBand }: { teams: TeamView[]; games: GameView[]; stories: StoryView[]; transition: StoryView[]; clips: ClipView[]; now: Date; followed: string[] | null; sponsorBand?: React.ReactNode }) {
  const { featured, upcoming, recent } = pickFeature(games, now)
  const next = upcoming.filter((g) => g.id !== featured?.id).slice(0, 6)
  const stripGames = [...recent.slice(0, 2).reverse(), ...upcoming.slice(0, 3)]
  const byTeam = new Map<number, GameView[]>()
  for (const g of games) byTeam.set(g.teamId, [...(byTeam.get(g.teamId) ?? []), g])
  const nextOf = (id: number): GameView | undefined => upcoming.find((g) => g.teamId === id)
  const teamOfGame = new Map(games.map((g) => [g.id, g.teamId]))
  const teamName = new Map(teams.map((t) => [t.id, t.name]))
  const teamOfStory = (s: StoryView): number | undefined => s.teamId ?? (s.gameId ? teamOfGame.get(s.gameId) : undefined)
  const latestStory = (teamId: number): StoryView | undefined => stories.find((s) => teamOfStory(s) === teamId)
  const [lead, ...rest] = stories
  const briefing = rest.slice(0, 4)
  const features = rest.slice(4, 7)
  const audio = stories.filter((x) => x.track).slice(0, 3)
  const [bigClip, ...moreClips] = clips

  return (
    <div className="pb-16">
      {!lead && <h1 className="sr-only">WUWF Sports</h1>}
      <ScoreStrip followed={followed} items={stripItems(stripGames, now)} />
      {featured && <Band game={featured} now={now} preview={stories.find((x) => x.gameId === featured.id)} />}

      <main className={`${wrap} pt-10`}>
        <div className={`grid gap-x-12 gap-y-10 ${stories.length > 0 ? 'md:grid-cols-[minmax(0,1fr)_minmax(0,22rem)]' : ''}`}>
          {lead && <LeadStory briefing={briefing} lead={lead} sport={teamName.get(teamOfStory(lead) ?? -1) ?? null} />}
          <section aria-labelledby="next-h" className="flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <SectionHeading as="h2" id="next-h" mark="blue" size="md">{featured && stateOfGame(featured, now).kind === 'live' ? 'Also coming up' : 'Scores & schedule'}</SectionHeading>
            </div>
            {next.length === 0 ? <p className="m-0 text-ink-3">No games are scheduled right now.</p> : next.map((g) => <GameRow game={g} key={g.id} now={now} />)}
          </section>
        </div>

        {features.length > 0 && (
          <section aria-label="More from the newsroom" className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(16rem,100%),1fr))]">
            {features.map((f) => (
              <Link className="flex flex-col gap-2 text-ink hover:no-underline" href={f.href} key={f.id}>
                <StoryPicture className="w-full" image={f.image} />
                <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">{teamName.get(teamOfStory(f) ?? -1) ?? 'Sports'}</span>
                <span className="font-serif text-xl font-semibold leading-snug">{f.title}</span>
                {f.byline && <span className="text-[0.8125rem] text-ink-3">{f.byline}</span>}
              </Link>
            ))}
          </section>
        )}

        {(bigClip || audio.length > 0) && (
          <section aria-labelledby="watch-h" className="-mx-4 flex flex-col gap-5 bg-surface-dark px-4 py-8 text-surface sm:mx-0 sm:rounded-lg sm:px-8">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="m-0 font-serif text-[1.625rem] font-semibold" id="watch-h">Watch &amp; listen</h2>
              <Link className="text-[0.9375rem] font-bold text-wuwf-lime" href="/sports/watch">All video and audio</Link>
            </div>
            <div className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
              {bigClip && (
                <Link className="group flex flex-col gap-2 text-surface hover:no-underline" href={`/video/${bigClip.slug}`}>
                  <span className="relative block aspect-video overflow-hidden rounded-4 bg-surface-dark-hover">
                    {bigClip.posterUrl && (
                      // eslint-disable-next-line @next/next/no-img-element -- a decorative poster; the link carries the title
                      <img alt="" className="absolute inset-0 size-full object-cover" loading="lazy" src={bigClip.posterUrl} />
                    )}
                    <span aria-hidden="true" className="absolute bottom-3 left-3 flex size-12 items-center justify-center rounded-pill bg-wuwf-lime text-surface-dark">▶</span>
                    {formatDuration(bigClip.durationSeconds) && <span className="absolute bottom-3 right-3 rounded-pill bg-surface-dark/80 px-2 py-0.5 font-mono text-xs">{formatDuration(bigClip.durationSeconds)}</span>}
                  </span>
                  <span className="text-xl font-bold leading-snug">{bigClip.title}</span>
                </Link>
              )}
              <ul className="m-0 flex list-none flex-col gap-3 p-0">
                {moreClips.slice(0, 3).map((c) => (
                  <li className="flex items-baseline gap-3 border-t border-surface-dark-line pt-3" key={c.id}>
                    <span className="min-w-14 font-mono text-xs text-surface-dark-text">Video{formatDuration(c.durationSeconds) ? ` · ${formatDuration(c.durationSeconds)}` : ''}</span>
                    <Link className="font-bold text-surface" href={`/video/${c.slug}`}>{c.title}</Link>
                  </li>
                ))}
                {audio.map((a) => a.track && (
                  <li className="flex flex-wrap items-center gap-3 border-t border-surface-dark-line pt-3" key={a.id}>
                    <PlayAudioButton track={a.track} />
                    <Link className="font-bold text-surface" href={a.href}>{a.title}</Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {sponsorBand}

        <section aria-labelledby="programs-h" className="flex scroll-mt-24 flex-col gap-3" id="programs">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <SectionHeading as="h2" id="programs-h" mark="blue" size="md">Every program</SectionHeading>
            <Link className="text-[0.9375rem] font-bold" href="/account">Follow teams for alerts</Link>
          </div>
          <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(17.5rem,100%),1fr))]">
            {teams.map((t) => {
              const mine = byTeam.get(t.id) ?? []
              const rec = recordText(mine)
              const n = nextOf(t.id)
              const story = latestStory(t.id)
              return (
                <Link className="flex flex-col gap-1.5 rounded-lg border border-rule px-5 py-4 text-ink hover:bg-surface-2 hover:no-underline" href={teamHref(t.slug)} key={t.id}>
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-lg font-bold uppercase tracking-wide">{t.name}</span>
                    <span className="text-[0.8125rem] text-ink-3">{t.kind === 'contest' && rec.played > 0 ? rec.text : null}</span>
                  </span>
                  {story && <span className="font-serif text-base font-semibold leading-snug">{story.title}</span>}
                  <span className="text-[0.8125rem] text-ink-3">{n ? `Next: ${dayLabel(n.startsAt)} · ${titleOf(n).replace(`${t.name} `, '')}` : 'No games scheduled'}</span>
                </Link>
              )
            })}
          </div>
        </section>

        {transition.length > 0 && (
          <section aria-labelledby="di-h" className="flex scroll-mt-24 flex-col gap-4" id="transition">
            <div className="flex flex-col gap-1">
              <span className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">Ongoing reporting</span>
              <SectionHeading as="h2" id="di-h" mark="blue" size="md">The D-I transition</SectionHeading>
              <p className="m-0 text-[0.9375rem] text-ink-2">Independent of UWF Athletics. WUWF&apos;s newsroom decides what is covered and how.</p>
            </div>
            <div className="grid gap-6 [grid-template-columns:repeat(auto-fit,minmax(min(16rem,100%),1fr))]">
              {transition.slice(0, 3).map((t) => (
                <Link className="flex flex-col gap-2 text-ink hover:no-underline" href={t.href} key={t.id}>
                  <StoryPicture className="w-full" image={t.image} />
                  <span className="font-serif text-lg font-semibold leading-snug">{t.title}</span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <section aria-labelledby="news-h" className="flex flex-col gap-3 rounded-lg bg-surface-2 p-8" id="newsletter">
          <h2 className="m-0 font-serif text-[1.625rem] font-bold text-ink" id="news-h">The week in Argonaut sports, every Friday</h2>
          <p className="m-0 max-w-[44rem] text-base text-ink-2">Results, what to watch this weekend and one story worth your time.</p>
          <div className="max-w-[32rem]"><SignupForm button="Sign up" kind="newsletter" label="Email address" note="We email you once to confirm. You can stop it any time from a link in each message." /></div>
        </section>
        <SupportStrip />
      </main>
    </div>
  )
}
