import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/Kit'
import { PlayAudioButton } from '@/components/ListenLive/PlayAudioButton'
import { formatDuration } from '@/lib/format'
import type { ClipView } from '@/lib/video/load'
import type { StoryView, TeamView } from '@/lib/sports/load'
import { recordText } from '@/lib/sports/load'
import { dayLabel, isToday, mediaChips, pickFeature, placeOf, resultLine, stateOfGame, timeLabel, titleOf, type GameView } from '@/lib/sports/view'

import { ScoreStrip, type StripItem } from './ScoreStrip'
import { SignupForm } from './SignupForm'
import { CONDENSED } from './fonts'
import { Badge, Chips, StoryPicture, gameHref, teamHref } from './parts'

function LeadStory({ lead, sport }: { lead: StoryView; sport: string | null }) {
  return (
    <article className="grid items-center gap-x-12 gap-y-6 md:grid-cols-2">
      <div className="flex min-w-0 flex-col gap-3.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">
            <span aria-hidden="true" className="size-[9px] rounded-pill bg-wuwf-blue-500" />
            {sport ?? 'WUWF Sports'}
          </span>
          {lead.byline && <span className="text-sm text-ink-3">By {lead.byline}</span>}
        </div>
        <h1 className="m-0 font-serif text-[2.25rem] font-semibold leading-[1.1] tracking-[-0.01em] md:text-[2.75rem]" id="lead-h">
          <Link className="text-ink hover:no-underline" href={lead.href}>{lead.title}</Link>
        </h1>
        {lead.dek && <p className="m-0 text-xl leading-[1.45] text-ink-2">{lead.dek}</p>}
        <div className="flex flex-wrap gap-2.5 pt-2">
          {lead.track && <PlayAudioButton track={lead.track} />}
          <Button href={lead.href} variant="outline">Read the story</Button>
        </div>
      </div>
      <Link href={lead.href}><StoryPicture className="aspect-[16/10] w-full !rounded-[1rem]" image={lead.image} /></Link>
    </article>
  )
}

function Briefing({ items, teamName, teamOf }: { items: StoryView[]; teamName: Map<number, string>; teamOf: (s: StoryView) => number | undefined }) {
  if (items.length === 0) return null
  return (
    <aside aria-labelledby="briefing-h">
      <h2 className="m-0 mb-3 font-serif text-[1.375rem] font-semibold text-ink" id="briefing-h"><span className="mark [--mk:var(--color-wuwf-lime)]">The Briefing</span></h2>
      <ol className="m-0 grid list-none gap-x-6 p-0 [grid-template-columns:repeat(auto-fit,minmax(min(15rem,100%),1fr))]">
        {items.map((s, i) => (
          <li className="flex items-start gap-3 border-t border-rule py-4" key={s.id}>
            <span aria-hidden="true" className="inline-flex size-[30px] flex-none items-center justify-center rounded-pill bg-wuwf-blue-100 font-serif text-[0.9375rem] font-bold text-wuwf-blue-700">{i + 1}</span>
            <Link className="flex min-w-0 flex-col gap-1.5 text-ink hover:no-underline" href={s.href}>
              <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">{teamName.get(teamOf(s) ?? -1) ?? 'WUWF Sports'}</span>
              <span className="font-serif text-lg font-semibold leading-[1.3]">{s.title}</span>
              {s.byline && <span className="text-xs text-ink-3">{s.byline}</span>}
            </Link>
          </li>
        ))}
      </ol>
    </aside>
  )
}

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
      meta: [g.teamName, ...mediaChips(g)].join(' · '),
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
  const features = rest.slice(4, 8)
  const shownTeams = teams.length > 8 ? teams.slice(0, 7) : teams
  const moreTeams = teams.length > 8 ? teams.slice(7) : []
  const audio = stories.filter((x) => x.track).slice(0, 3)
  const [bigClip, ...moreClips] = clips

  return (
    <div className="pb-16">
      {!lead && <h1 className="sr-only">WUWF Sports</h1>}
      <ScoreStrip followed={followed} items={stripItems(stripGames, now)} />
      {featured && <Band game={featured} now={now} preview={stories.find((x) => x.gameId === featured.id)} />}

      <main className="container flex flex-col gap-10 pb-10 pt-12">
        {lead && <LeadStory lead={lead} sport={teamName.get(teamOfStory(lead) ?? -1) ?? null} />}
        <Briefing items={briefing} teamName={teamName} teamOf={teamOfStory} />
        <section aria-labelledby="next-h" className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="m-0 font-serif text-[1.375rem] font-semibold text-ink" id="next-h"><span className="mark [--mk:var(--color-wuwf-blue-100)]">{featured && stateOfGame(featured, now).kind === 'live' ? 'Also coming up' : 'Next up'}</span></h2>
            <Link className="text-[0.9375rem] font-bold" href="/sports/schedule">Scores &amp; schedule</Link>
          </div>
          {next.length === 0 ? <p className="m-0 text-ink-3">No games are scheduled right now.</p> : (
            <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(17.5rem,100%),1fr))]">
              {next.slice(0, 3).map((g) => (
                <Link className="flex items-baseline gap-4 rounded-lg border border-rule-strong px-[1.125rem] py-4 text-ink hover:no-underline" href={gameHref(g)} key={g.id}>
                  <span className={`${CONDENSED} min-w-16 flex-none text-xl uppercase text-wuwf-blue-700`}>{isToday(g, now) ? timeLabel(g) : `${dayLabel(g.startsAt).split(',')[0]} ${timeLabel(g)}`}</span>
                  <span className="flex min-w-0 flex-col gap-1">
                    <span className="text-base font-bold leading-[1.3]">{titleOf(g)}</span>
                    <span className="text-[0.8125rem] text-ink-3">{[g.teamName, ...mediaChips(g)].filter(Boolean).join(' · ')}</span>
                  </span>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>

      {features.length > 0 && (
        <section aria-label="More from the newsroom" className="container grid gap-8 pb-14 [grid-template-columns:repeat(auto-fit,minmax(min(16.25rem,100%),1fr))]">
          {features.map((f) => (
            <Link className="flex flex-col gap-2.5 border-t border-rule pt-6 text-ink hover:no-underline" href={f.href} key={f.id}>
              <StoryPicture className="w-full" image={f.image} />
              <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">{teamName.get(teamOfStory(f) ?? -1) ?? 'WUWF Sports'}</span>
              <span className="font-serif text-xl font-semibold leading-[1.22]">{f.title}</span>
              {f.byline && <span className="text-[0.8125rem] text-ink-3">{f.byline}</span>}
            </Link>
          ))}
        </section>
      )}

      {(bigClip || audio.length > 0) && (
        <section aria-labelledby="watch-h" className="bg-surface-dark text-surface">
          <div className="container flex flex-col gap-5 py-12">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="m-0 font-serif text-[1.875rem] font-bold" id="watch-h">Watch &amp; listen</h2>
              <Link className="text-[0.9375rem] font-bold text-wuwf-lime" href="/sports/watch">All video and audio</Link>
            </div>
            <div className="grid gap-6 lg:grid-cols-3">
              {bigClip && (
                <Link className="flex min-w-0 flex-col gap-2.5 text-surface hover:no-underline lg:col-span-2" href={`/video/${bigClip.slug}`}>
                  <span className="relative block aspect-video overflow-hidden rounded-[1rem] bg-surface-dark-hover">
                    {bigClip.posterUrl && (
                      // eslint-disable-next-line @next/next/no-img-element -- a decorative poster; the link carries the title
                      <img alt="" className="absolute inset-0 size-full object-cover" loading="lazy" src={bigClip.posterUrl} />
                    )}
                    {formatDuration(bigClip.durationSeconds) && <span className={`${CONDENSED} absolute bottom-3 right-4 text-base`}>{formatDuration(bigClip.durationSeconds)}</span>}
                  </span>
                  <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-wuwf-lime">{bigClip.series?.title ?? 'WUWF Sports video'}</span>
                  <span className="font-serif text-2xl font-semibold leading-[1.2]">{bigClip.title}</span>
                </Link>
              )}
              <ul className="m-0 flex min-w-0 list-none flex-col p-0">
                {moreClips.slice(0, 4 - Math.min(audio.length, 2)).map((c) => (
                  <li key={c.id}>
                    <Link className="flex items-center gap-3.5 border-b border-surface-dark-line py-3 text-surface hover:no-underline" href={`/video/${c.slug}`}>
                      <span className="relative flex aspect-video w-28 flex-none items-end justify-end overflow-hidden rounded-lg bg-surface-dark-hover p-1.5">
                        {c.posterUrl && (
                          // eslint-disable-next-line @next/next/no-img-element -- a decorative poster; the link carries the title
                          <img alt="" className="absolute inset-0 size-full object-cover" loading="lazy" src={c.posterUrl} />
                        )}
                        {formatDuration(c.durationSeconds) && <span className={`${CONDENSED} relative text-[0.8125rem]`}>{formatDuration(c.durationSeconds)}</span>}
                      </span>
                      <span className="flex flex-col gap-0.5">
                        <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-surface-dark-text">{c.series?.title ?? 'Video'}</span>
                        <span className="text-[0.9375rem] font-semibold leading-[1.3]">{c.title}</span>
                      </span>
                    </Link>
                  </li>
                ))}
                {audio.slice(0, 2).map((a) => a.track && (
                  <li className="flex items-center gap-3.5 border-b border-surface-dark-line py-3" key={a.id}>
                    <span className="flex w-28 flex-none justify-center"><PlayAudioButton track={a.track} /></span>
                    <Link className="flex flex-col gap-0.5 text-surface hover:no-underline" href={a.href}>
                      <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-surface-dark-text">Audio</span>
                      <span className="text-[0.9375rem] font-semibold leading-[1.3]">{a.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {sponsorBand}

      <section aria-labelledby="programs-h" className="container flex scroll-mt-24 flex-col gap-6 py-14" id="programs">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="m-0 font-serif text-[1.875rem] font-semibold text-ink" id="programs-h"><span className="mark [--mk:var(--color-wuwf-blue-100)]">Every program</span></h2>
          <Link className="text-[0.9375rem] font-bold" href="/account">Follow teams for alerts</Link>
        </div>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(17.5rem,100%),1fr))]">
          {shownTeams.map((t) => {
            const mine = byTeam.get(t.id) ?? []
            const rec = recordText(mine)
            const n = nextOf(t.id)
            const story = latestStory(t.id)
            return (
              <Link className="flex flex-col gap-1.5 rounded-lg border border-rule px-5 py-4 text-ink hover:no-underline" href={teamHref(t.slug)} key={t.id}>
                <span className="flex items-baseline justify-between gap-3">
                  <span className={`${CONDENSED} text-[1.3125rem] uppercase tracking-[0.02em]`}>{t.name}</span>
                  <span className="text-[0.8125rem] text-ink-3">{t.kind === 'contest' && rec.played > 0 ? rec.text : mine.length === 0 ? 'Season complete' : ''}</span>
                </span>
                {story && <span className="font-serif text-base font-semibold leading-[1.3]">{story.title}</span>}
                <span className="text-[0.8125rem] text-ink-3">{n ? `${dayLabel(n.startsAt)} ${titleOf(n).replace(`${t.name} `, '')}` : 'No games scheduled'}</span>
              </Link>
            )
          })}
          {moreTeams.length > 0 && (
            <Link className="flex flex-col gap-1.5 rounded-lg border border-rule px-5 py-4 text-ink hover:no-underline" href="/sports/teams">
              <span className="flex items-baseline justify-between gap-3">
                <span className={`${CONDENSED} text-[1.3125rem] uppercase tracking-[0.02em]`}>More teams</span>
                <span className="text-[0.8125rem] text-ink-3">{moreTeams.length} programs</span>
              </span>
              <span className="font-serif text-base font-semibold leading-[1.3]">{moreTeams.map((t) => t.name).join(', ')}</span>
              <span className="text-[0.8125rem] text-ink-3">See all {teams.length} teams</span>
            </Link>
          )}
        </div>
      </section>

      {transition.length > 0 && (
        <section aria-labelledby="di-h" className="scroll-mt-24 bg-wuwf-teal text-surface" id="transition">
          <div className="container grid items-start gap-6 py-12 [grid-template-columns:repeat(auto-fit,minmax(min(17.5rem,100%),1fr))]">
            <div className="flex flex-col gap-3">
              <span className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-lime">Ongoing reporting</span>
              <h2 className="m-0 font-serif text-[1.875rem] font-bold leading-[1.15]" id="di-h">The D-I transition</h2>
              <p className="m-0 text-base leading-normal text-wuwf-teal-100">Independent of UWF Athletics. WUWF&apos;s newsroom decides what is covered and how.</p>
            </div>
            {transition.slice(0, 3).map((t) => (
              <Link className="flex flex-col gap-2 rounded-lg bg-surface p-5 text-ink hover:no-underline" href={t.href} key={t.id}>
                <span className="text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-wuwf-teal">{teamName.get(teamOfStory(t) ?? -1) ?? 'WUWF Sports'}</span>
                <span className="font-serif text-[1.1875rem] font-semibold leading-tight">{t.title}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section aria-label="Email and support" className="container grid scroll-mt-24 gap-6 py-14 [grid-template-columns:repeat(auto-fit,minmax(min(22.5rem,100%),1fr))]" id="newsletter">
        <div className="flex flex-col gap-3.5 rounded-lg bg-surface-dark p-8 text-surface">
          <h2 className="m-0 font-serif text-[1.625rem] font-bold">The week in Argonaut sports, every Friday</h2>
          <p className="m-0 text-base text-surface-dark-text">Results, what to watch this weekend and one story worth your time.</p>
          <SignupForm button="Sign up" hideLabel kind="newsletter" label="Email address" note="We email you once to confirm. You can stop it any time from a link in each message." onDark placeholder="Email address" />
        </div>
        <div className="flex flex-col items-start gap-3.5 rounded-lg bg-surface-2 p-8">
          <h2 className="m-0 font-serif text-[1.625rem] font-bold text-ink">This coverage is listener supported</h2>
          <p className="m-0 text-base text-ink-2">A full-time athletics reporter and a student sports desk exist because members fund them.</p>
          <Button href="/support" size="lg" variant="action">Become a sustaining member</Button>
        </div>
      </section>
    </div>
  )
}
