import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/Kit'
import { formatDuration } from '@/lib/format'
import type { UpdateView, StoryView } from '@/lib/sports/load'
import { recordText } from '@/lib/sports/load'
import type { FollowState } from '@/lib/sports/follow-store'
import type { ClipView } from '@/lib/video/load'
import { dayLabel, longDayLabel, mediaChips, placeOf, resultLine, siteOf, stateOfGame, timeLabel, versus, type GameView } from '@/lib/sports/view'

import { AutoRefresh } from './AutoRefresh'
import { LiveUpdates } from './LiveUpdates'
import { BoxScoreTabs } from './BoxScoreTabs'
import { CONDENSED } from './fonts'
import { gameLeaders } from '@/lib/sports/leaders'

import { FollowButton } from './Follow'
import { SignupForm } from './SignupForm'
import { Badge, gameHref, teamHref } from './parts'

function Linescore({ game }: { game: GameView }) {
  if (game.periods.length === 0 || game.opponent === null) return null
  return (
    <div className="flex flex-col gap-2">
      <h2 className="m-0 text-[0.75rem] font-bold uppercase tracking-[0.08em] text-ink-3">Scoring</h2>
      <table className="w-full border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Score by period</caption>
        <thead>
          <tr className="text-[0.75rem] uppercase tracking-[0.06em] text-ink-2">
            <th className="border-b-2 border-ink px-2 py-2 text-left font-bold" scope="col">Team</th>
            {game.periods.map((p) => <th className="border-b-2 border-ink px-2 py-2 text-right font-bold" key={p.label} scope="col">{p.label}</th>)}
            <th className="border-b-2 border-ink px-2 py-2 text-right font-bold" scope="col">Total</th>
          </tr>
        </thead>
        <tbody>
          {([['West Florida', 'uwf', game.uwfScore], [game.opponent, 'opponent', game.opponentScore]] as const).map(([name, key, total]) => (
            <tr key={name}>
              <th className="border-b border-rule px-2 py-2.5 text-left font-bold" scope="row">{name}</th>
              {game.periods.map((p) => <td className="border-b border-rule px-2 py-2.5 text-right tabular-nums" key={p.label}>{p[key]}</td>)}
              <td className={`${CONDENSED} border-b border-rule px-2 py-2.5 text-right text-lg`}>{total ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/**
 * How to watch and listen. Only what the record actually has: WUWF names the broadcaster's own page and links to it; it does not embed or restream a
 * rights holder's video unless the game is marked as an authorized embed, and says plainly when there is nothing to watch.
 */
function WatchListen({ game, state }: { game: GameView; state: ReturnType<typeof stateOfGame> }) {
  const over = state.kind === 'final' || state.kind === 'canceled'
  const chips = mediaChips(game)
  return (
    <section aria-labelledby="watch-h" className="flex flex-col gap-3 rounded-lg bg-surface-dark p-6 text-surface" id="media">
      <h2 className="m-0 font-serif text-2xl font-semibold" id="watch-h">Watch and listen</h2>
      {game.mediaMode === 'none' || (over && chips.length === 0) ? (
        <p className="m-0 text-base text-surface-dark-text">{over ? 'No broadcast of this game is available here.' : 'This game is not broadcast. WUWF will have scores and coverage.'}</p>
      ) : (
        <>
          {game.mediaMode === 'external' && game.externalUrl && (
            <div className="flex flex-col items-start gap-2">
              <p className="m-0 text-base text-surface-dark-text">
                {over ? 'Replay' : 'Video'} is carried by <strong>{game.externalLabel ?? 'another broadcaster'}</strong>, not WUWF. It opens on their site.
              </p>
              <Button href={game.externalUrl} variant="onDark">{over ? 'Find the replay' : `Watch on ${game.externalLabel ?? 'the broadcaster'}`}</Button>
            </div>
          )}
          {game.mediaMode === 'external' && !game.externalUrl && <p className="m-0 text-base text-surface-dark-text">Video is on {game.externalLabel ?? 'another broadcaster'}. Check the athletics site for the link.</p>}
          {(game.mediaMode === 'audio' || game.audioChannel) && <p className="m-0 text-base text-surface-dark-text">{over ? 'WUWF carried the radio call of this game.' : 'WUWF carries the radio call of this game.'}</p>}
          {(game.mediaMode === 'audio' || game.audioChannel) && !over && <div><Button href="/listen" variant="play">Listen live</Button></div>}
          {game.mediaMode === 'wuwf-video' && <p className="m-0 text-base text-surface-dark-text">WUWF streams this game.</p>}
        </>
      )}
    </section>
  )
}

export function GameCenter({ game, stories, updates, clips, now, teamGames = [], follow }: { game: GameView; stories: StoryView[]; updates: UpdateView[]; clips: ClipView[]; now: Date; teamGames?: GameView[]; follow?: FollowState }) {
  const state = stateOfGame(game, now)
  const result = resultLine(game)
  const isMeet = game.kind === 'meet'
  const showScore = (state.kind === 'live' || state.kind === 'final') && !isMeet && game.uwfScore !== null && game.opponentScore !== null
  const needsScoreNote = state.kind === 'check-back'
  const tables = game.boxScore
  const rec = recordText(teamGames.filter((g) => g.id !== game.id || state.kind === 'final'))
  const nextUp = teamGames.find((g) => g.id !== game.id && g.startsAt > game.startsAt && stateOfGame(g, now).kind === 'upcoming')
  const leaders = gameLeaders(game)
  const goingLines = [['Doors', game.gameDay.doors], ['Parking', game.gameDay.parking], ['Students', game.gameDay.students]].filter((l): l is [string, string] => Boolean(l[1]))
  const lead = stories[0] ?? null
  const isFinal = state.kind === 'final'
  const isPre = state.kind === 'upcoming'
  const initials = (n: string) => n.split(/\s+/).filter(Boolean).map((w) => w[0]).join('').slice(0, 3).toUpperCase()
  const home = game.homeAway === 'home' ? 'Home' : game.homeAway === 'away' ? 'Away' : null
  const tabs = [
    { href: '#overview', label: 'Overview', show: true },
    { href: '#updates', label: 'Live updates', show: updates.length > 0 || state.kind === 'live' },
    { href: '#box', label: 'Box score', show: tables.length > 0 },
    { href: '#media', label: 'Video & audio', show: true },
    { href: '#coverage', label: 'Coverage', show: stories.length > 0 },
  ].filter((t) => t.show)
  const clock = state.kind === 'live' ? 'Live' : isFinal ? 'Final' : isPre ? timeLabel(game) : null
  const circle = 'inline-flex size-16 flex-none items-center justify-center rounded-full text-2xl'
  return (
    <div className="pb-16">
      <header className="border-t border-surface-dark-hover bg-surface-dark text-surface">
        <div className="container flex flex-col gap-6 pt-7">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <Badge game={game} now={now} onDark />
            <Link className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-lime" href={teamHref(game.teamSlug)}>{game.teamName}</Link>
            <span className="text-xs font-bold uppercase tracking-[0.08em] text-surface-dark-text">{[longDayLabel(game.startsAt), timeLabel(game), siteOf(game) || placeOf(game)].filter(Boolean).join(' · ')}</span>
          </div>
          <h1 className="sr-only">{isMeet ? versus(game) : `West Florida ${versus(game)}`}</h1>
          {isMeet ? (
            <div className="flex flex-col gap-2">
              <p className="m-0 font-serif text-4xl font-semibold leading-tight">{versus(game)}</p>
              {result && <p className="m-0 text-2xl font-bold">{result}</p>}
            </div>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(15rem,100%),1fr))] items-center gap-x-8 gap-y-4">
              <div className="flex items-center gap-4">
                <span aria-hidden="true" className={`${circle} ${CONDENSED} bg-wuwf-blue-700`}>UWF</span>
                <span className="flex flex-col gap-0.5"><span className="font-serif text-[1.75rem] font-bold">West Florida</span><span className="text-sm text-surface-dark-text">{[game.kind === 'contest' && rec.played > 0 ? rec.text : null, home].filter(Boolean).join(' · ')}</span></span>
                {showScore && <span className={`${CONDENSED} ml-auto text-[6rem] leading-[0.9] text-wuwf-lime`}>{game.uwfScore}</span>}
              </div>
              <div className="flex flex-col items-center gap-1 text-center">
                {clock && <span className={`${CONDENSED} text-[2rem] tracking-[0.03em]`}>{clock}</span>}
                {state.kind === 'upcoming' && <span className="text-sm text-surface-dark-text">{dayLabel(game.startsAt)}</span>}
              </div>
              <div className="flex items-center gap-4">
                {showScore && <span className={`${CONDENSED} mr-auto text-[6rem] leading-[0.9]`}>{game.opponentScore}</span>}
                <span className="ml-auto flex flex-col gap-0.5 text-right"><span className="font-serif text-[1.75rem] font-bold">{game.opponent}</span><span className="text-sm text-surface-dark-text">{game.homeAway === 'home' ? 'Away' : game.homeAway === 'away' ? 'Home' : ''}</span></span>
                <span aria-hidden="true" className={`${circle} ${CONDENSED} bg-surface-dark-hover`}>{initials(game.opponent ?? '')}</span>
              </div>
            </div>
          )}
          {needsScoreNote && <p className="m-0 text-base text-surface-dark-text">This game was marked live, but the score has not been updated recently. Check the athletics site for the latest.</p>}
          {game.note && <p className="m-0 text-base text-surface-dark-text">{game.note}</p>}
          {game.ticketsUrl && isPre && <div><Button href={game.ticketsUrl} variant="onDark">Tickets on the athletics site</Button></div>}
          <nav aria-label="Game center" className="-mb-px flex gap-x-7 overflow-x-auto whitespace-nowrap border-t border-surface-dark-hover text-[0.9375rem] font-bold">
            {tabs.map((t, n) => (
              <a className={`inline-flex min-h-12 items-center hover:no-underline ${n === 0 ? 'text-surface shadow-[inset_0_-3px_0_var(--color-wuwf-lime)]' : 'text-surface-dark-text'}`} href={t.href} key={t.href}>{t.label}</a>
            ))}
          </nav>
        </div>
      </header>
      <main className="container grid gap-10 pt-10 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" id="overview">
        <div className="flex min-w-0 flex-col gap-10">
          {(state.kind === 'live' || state.kind === 'check-back') && <AutoRefresh />}
          <WatchListen game={game} state={state} />
          {(isPre || isFinal) && lead && (
            <section className="flex flex-col gap-3.5">
              <span className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">{isFinal ? 'Recap' : 'Preview'}</span>
              <h2 className="m-0 font-serif text-4xl font-semibold leading-[1.12]"><Link className="text-ink hover:no-underline" href={lead.href}>{lead.title}</Link></h2>
              {lead.dek && <p className="m-0 font-serif text-[1.1875rem] leading-normal text-ink-2">{lead.dek}</p>}
              {lead.byline && <p className="m-0 text-sm text-ink-3">By {lead.byline}</p>}
              {clips.length > 0 && (
                <div className="mt-2 grid grid-cols-[repeat(auto-fit,minmax(min(12.5rem,100%),1fr))] gap-4">
                  {clips.slice(0, 3).map((c) => (
                    <Link className="flex flex-col gap-2 text-ink hover:no-underline" href={c.story?.href ?? `/watch/${c.slug}`} key={c.id}>
                      <span className="relative flex aspect-video items-end justify-between rounded-4 bg-surface-dark p-2 text-xs text-surface-dark-text">
                        {/* eslint-disable-next-line @next/next/no-img-element -- a clip poster */}
                        {c.posterUrl && <img alt="" className="absolute inset-0 size-full rounded-4 object-cover" loading="lazy" src={c.posterUrl} />}
                        <span className="relative">{c.series?.title ?? 'Video'}</span>
                        {formatDuration(c.durationSeconds) && <span className={`${CONDENSED} relative text-sm text-surface`}>{formatDuration(c.durationSeconds)}</span>}
                      </span>
                      <span className="text-[0.9375rem] font-semibold leading-snug">{c.title}</span>
                    </Link>
                  ))}
                </div>
              )}
            </section>
          )}
          <div className="scroll-mt-24" id="updates"><LiveUpdates live={state.kind === 'live'} updates={updates} /></div>
          {!isFinal && !isPre && clips.length > 0 && (
            <section aria-labelledby="clips-h" className="flex flex-col gap-3">
              <h2 className="m-0 font-serif text-[1.375rem] font-semibold" id="clips-h"><span className="mark [--mk:var(--color-wuwf-blue-100)]">Video from this game</span></h2>
              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(12.5rem,100%),1fr))] gap-4">
                {clips.slice(0, 3).map((c) => <Link className="text-[0.9375rem] font-semibold text-ink" href={c.story?.href ?? `/watch/${c.slug}`} key={c.id}>{c.title}</Link>)}
              </div>
            </section>
          )}
          {tables.length > 0 && (
            <section aria-labelledby="box-h" className="flex scroll-mt-24 flex-col gap-3" id="box">
              <h2 className="m-0 font-serif text-[1.375rem] font-semibold" id="box-h"><span className="mark [--mk:var(--color-wuwf-blue-100)]">Box score</span></h2>
              <BoxScoreTabs tables={tables} />
              <p className="m-0 text-[0.8125rem] text-ink-3">{game.boxScoreSource === 'desk' ? 'Entered by the WUWF sports desk.' : 'Official statistics from the athletics department.'}</p>
            </section>
          )}
          {stories.length > 0 && (
            <section aria-labelledby="coverage-h" className="flex scroll-mt-24 flex-col" id="coverage">
              <h2 className="m-0 mb-1 font-serif text-[1.375rem] font-semibold" id="coverage-h"><span className="mark [--mk:var(--color-wuwf-blue-100)]">Coverage of this game</span></h2>
              {stories.map((s) => (
                <Link className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-rule py-3.5 text-ink hover:no-underline" href={s.href} key={s.id}>
                  <span className="w-[7.5rem] flex-none text-[0.6875rem] font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">{s.id === lead?.id ? (isFinal ? 'Recap' : isPre ? 'Preview' : 'Story') : s.track ? 'Audio' : 'Story'}</span>
                  <span className="min-w-0 flex-[1_1_20rem] font-serif text-lg leading-tight">{s.title}</span>
                  {s.byline && <span className="text-[0.8125rem] text-ink-3">{s.byline}</span>}
                </Link>
              ))}
              <p className="m-0 mt-2 text-[0.8125rem] text-ink-3">Reported by WUWF&apos;s newsroom, independent of UWF Athletics.</p>
            </section>
          )}
        </div>
        <aside className="flex min-w-0 flex-col gap-8" id="stats">
          {isFinal && <Linescore game={game} />}
          {(leaders.points || leaders.rebounds || leaders.assists) && (
            <div className="flex flex-col gap-1">
              <h2 className="m-0 mb-1 text-[0.75rem] font-bold uppercase tracking-[0.08em] text-ink-3">Game leaders</h2>
              {([['Points', leaders.points], ['Rebounds', leaders.rebounds], ['Assists', leaders.assists]] as const).map(([label, l]) => l && (
                <div className="flex items-baseline justify-between gap-3 border-t border-rule py-2.5" key={label}><span className="text-[0.9375rem] font-bold">{l.who} <span className="font-normal text-ink-3">{label}</span></span><span className={`${CONDENSED} text-lg`}>{l.text}</span></div>
              ))}
            </div>
          )}
          {(goingLines.length > 0 || (game.ticketsUrl && isPre)) && (
            <div className="flex flex-col gap-1">
              <h2 className="m-0 mb-1 text-[0.75rem] font-bold uppercase tracking-[0.08em] text-ink-3">If you are going</h2>
              {goingLines.map(([label, v]) => <div className="flex justify-between gap-3 border-t border-rule py-2.5 text-[0.9375rem]" key={label}><span className="font-bold">{label}</span><span className="text-right">{v}</span></div>)}
              {game.ticketsUrl && isPre && <a className="inline-flex min-h-11 items-center border-t border-rule text-[0.9375rem] font-bold" href={game.ticketsUrl}>Tickets at the athletics site (official UWF Athletics)</a>}
            </div>
          )}
          {isPre && game.kind === 'contest' && (
            <section aria-label="Remind me" className="flex flex-col gap-2 rounded-lg border border-rule-strong p-5">
              <SignupForm button="Remind me" game={game.id} kind="reminder" label="Email me 15 minutes before it starts" note="One confirmation email, then one reminder for this game." />
            </section>
          )}
          <section aria-label={`Follow ${game.teamName}`} className="flex flex-col items-start gap-2.5 rounded-lg border border-rule-strong p-5">
            <h2 className="m-0 font-serif text-[1.1875rem] font-semibold">Follow {game.teamName}</h2>
            <p className="m-0 text-sm text-ink-2">Start times, finals and the recap when it publishes.</p>
            {follow && <FollowButton following={follow.followed.includes(game.teamSlug)} name={game.teamName} signedIn={follow.signedIn} slug={game.teamSlug} />}
            <SignupForm button="Get game-day alerts" kind="alerts" label={`Game-day alerts for ${game.teamName}`} note="An email on the morning of each game, with the time and where to watch or listen. Stop any time." team={game.teamSlug} />
            {nextUp && <Link className="inline-flex min-h-11 items-center text-sm font-bold" href={gameHref(nextUp)}>Next: {dayLabel(nextUp.startsAt)} {timeLabel(nextUp)} {versus(nextUp)}</Link>}
          </section>
        </aside>
      </main>
    </div>
  )
}
