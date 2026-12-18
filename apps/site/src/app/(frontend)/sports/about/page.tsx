import type { Metadata } from 'next'
import Link from 'next/link'

import { PageSeen } from '@/components/Analytics/PageSeen'
import { SupportStrip } from '@/components/Sports/parts'
import { listPageRef } from '@/lib/analytics/pages'

export const dynamic = 'force-dynamic'

const h2 = 'm-0 font-serif text-2xl font-semibold text-ink'
const p = 'm-0 text-base leading-relaxed text-ink-2'

export default function SportsAboutPage() {
  return (
    <div className="container flex max-w-[48rem] flex-col gap-8 pb-16 pt-10">
      <PageSeen page={listPageRef('sports')} />
      <header className="flex flex-col gap-2">
        <span className="text-xs font-bold uppercase tracking-[0.08em] text-wuwf-blue-700">WUWF Sports</span>
        <h1 className="m-0 font-serif text-4xl font-semibold leading-tight text-ink md:text-5xl">About WUWF Sports</h1>
        <p className="m-0 text-lg text-ink-2">Independent public-media coverage of UWF Argonaut athletics as the university moves to NCAA Division I.</p>
      </header>
      <section className="flex flex-col gap-2" aria-labelledby="indep">
        <h2 className={h2} id="indep">Independent of UWF Athletics</h2>
        <p className={p}>WUWF is the public radio and media service at the University of West Florida. Its newsroom decides what it covers and how, and UWF Athletics does not edit or approve that reporting. Stories and video from WUWF are labeled as WUWF&apos;s.</p>
      </section>
      <section className="flex flex-col gap-2" aria-labelledby="official">
        <h2 className={h2} id="official">What is official, and what is ours</h2>
        <p className={p}>Official game broadcasts are produced by the university and the conference, and each game&apos;s page names who carries it before you tap. Schedules come from the official athletics calendar, box scores from the athletics site, and conference standings from the conference&apos;s site, with the source shown. The desk types live updates and anything it corrects by hand.</p>
      </section>
      <section className="flex flex-col gap-2" aria-labelledby="funded">
        <h2 className={h2} id="funded">How it is paid for</h2>
        <p className={p}>This coverage is supported by members and by underwriters. A sponsor message is always labeled as one and never edits or appears inside a story. <Link className="font-bold" href="/support">Become a sustaining member</Link> to support it.</p>
      </section>
      <section className="flex flex-col gap-2" aria-labelledby="email">
        <h2 className={h2} id="email">Email</h2>
        <p className={p}>A Friday email of the week in Argonaut sports, one reminder before a game, and game-day alerts for a team are all optional, need no account, and each confirms by link first. <Link className="font-bold" href="/sports#newsletter">Sign up for the Friday email</Link>.</p>
      </section>
      <SupportStrip />
    </div>
  )
}

export const metadata: Metadata = {
  title: 'About WUWF Sports',
  description: 'How WUWF Sports works: independent reporting on UWF Argonaut athletics, what is official and what is WUWF\'s, and how it is funded.',
  alternates: { canonical: '/sports/about' },
}
