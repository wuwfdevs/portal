import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import React from 'react'

import { Button } from '@/components/Kit'
import { isToken } from '@/lib/sports/signups'

import { settle } from '../actions'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: 'WUWF Sports email', robots: { index: false, follow: false } }

type Args = { params: Promise<{ action: string }>; searchParams: Promise<{ t?: string; a?: string }> }

const DONE: Record<string, string> = {
  confirm: 'You are signed up. Each message has a link to stop it.',
  unsubscribe: 'Done. These emails have stopped.',
  missing: 'We could not find that signup. It may already have been ended.',
}

export default async function SportsEmailPage({ params, searchParams }: Args) {
  const { action } = await params
  const { t, a } = await searchParams
  if (action === 'done') {
    return (
      <main className="container flex max-w-[40rem] flex-col gap-4 py-16">
        <h1 className="m-0 font-serif text-3xl font-semibold text-ink">WUWF Sports email</h1>
        <p className="m-0 text-base text-ink-2">{DONE[a ?? ''] ?? DONE.missing}</p>
        <Link className="font-bold" href="/sports">Back to WUWF Sports</Link>
      </main>
    )
  }
  if (action !== 'confirm' && action !== 'unsubscribe') notFound()
  const unsub = action === 'unsubscribe'
  return (
    <main className="container flex max-w-[40rem] flex-col gap-4 py-16">
      <h1 className="m-0 font-serif text-3xl font-semibold text-ink">{unsub ? 'Stop WUWF Sports emails' : 'Confirm your WUWF Sports email'}</h1>
      {isToken(t) ? (
        <form action={settle} className="flex flex-col items-start gap-4">
          <input name="t" type="hidden" value={t} />
          <input name="action" type="hidden" value={action} />
          <p className="m-0 text-base text-ink-2">{unsub ? 'Press the button and these emails stop. You can sign up again at any time.' : 'Press the button to start receiving this email. You can stop it at any time from a link in each message.'}</p>
          <Button type="submit" variant="action">{unsub ? 'Stop these emails' : 'Yes, send me this'}</Button>
        </form>
      ) : (
        <p className="m-0 text-base text-ink-2">This link is not complete. Open it again from the email.</p>
      )}
    </main>
  )
}
