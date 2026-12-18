import type { Metadata } from 'next'
import Link from 'next/link'

import { PageSeen } from '@/components/Analytics/PageSeen'
import { SectionHeading } from '@/components/Kit'
import { ClipRail } from '@/components/Video/ClipRail'
import { listPageRef } from '@/lib/analytics/pages'
import { loadSportsClips, loadTeams } from '@/lib/sports/load'

export const dynamic = 'force-dynamic'

/** WUWF's own sports video, one rail per program. Official broadcasts are not here: a game's page links to the broadcaster that carries it. */
export default async function SportsWatchPage() {
  const [teams, clips] = await Promise.all([loadTeams(), loadSportsClips({ limit: 200 })])
  const rows = teams.map((t) => ({ team: t, clips: clips.filter((c) => c.teamId === t.id) })).filter((r) => r.clips.length > 0)
  const untagged = clips.filter((c) => !teams.some((t) => t.id === c.teamId))
  return (
    <div className="container flex flex-col gap-10 pb-16 pt-8">
      <PageSeen page={listPageRef('sports')} />
      <header className="flex flex-col gap-2">
        <Link className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-blue-700" href="/sports">WUWF Sports</Link>
        <h1 className="m-0 font-serif text-4xl font-semibold leading-tight text-ink md:text-5xl">Watch</h1>
        <p className="m-0 max-w-[44rem] text-lg text-ink-2">Video from WUWF&apos;s sports newsroom. Live games are carried by the university and the conference, and each game&apos;s page links to where.</p>
      </header>
      {clips.length === 0 ? (
        <p className="m-0 text-ink-3">No sports video is published yet.</p>
      ) : (
        <>
          {rows.map((r) => (
            <section aria-labelledby={`w-${r.team.slug}`} className="flex flex-col gap-3" key={r.team.id}>
              <SectionHeading as="h2" id={`w-${r.team.slug}`} mark="blue" size="md">{r.team.name}</SectionHeading>
              <ClipRail clips={r.clips} label={`${r.team.name} video`} />
            </section>
          ))}
          {untagged.length > 0 && (
            <section aria-labelledby="w-more" className="flex flex-col gap-3">
              <SectionHeading as="h2" id="w-more" mark="blue" size="md">More video</SectionHeading>
              <ClipRail clips={untagged} label="More sports video" />
            </section>
          )}
        </>
      )}
    </div>
  )
}

export const metadata: Metadata = { title: 'Watch · WUWF Sports', description: 'Video from WUWF Sports: highlights, press conferences and features from the newsroom.', alternates: { canonical: '/sports/watch' } }
