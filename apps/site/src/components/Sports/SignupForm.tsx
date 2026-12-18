'use client'

import React, { useActionState } from 'react'

import { Button } from '@/components/Kit'
import { signUp, type SignupState } from '@/app/(frontend)/sports/email/actions'

const idle: SignupState = { status: 'idle', message: '' }

/**
 * One email field and one button for a Sports email: the Friday digest, a reminder before a game, or a team's game-day alert. It confirms by link before anything is
 * sent, says so in its own words, and says plainly when the site cannot send email. `onDark` is for a dark band.
 */
export function SignupForm({ kind, label, button, team, game, onDark = false, note }: { kind: 'newsletter' | 'reminder' | 'alerts'; label: string; button: string; team?: string; game?: number; onDark?: boolean; note?: string }) {
  const [state, action, pending] = useActionState(signUp, idle)
  if (state.status === 'sent' || state.status === 'already') {
    return <p className={`m-0 text-base font-semibold ${onDark ? 'text-surface' : 'text-ink'}`} role="status">{state.message}</p>
  }
  return (
    <form action={action} className="flex flex-col gap-2">
      <input name="kind" type="hidden" value={kind} />
      {team && <input name="team" type="hidden" value={team} />}
      {game && <input name="game" type="hidden" value={game} />}
      <label className={`text-[0.9375rem] font-bold ${onDark ? 'text-surface' : 'text-ink'}`} htmlFor={`su-${kind}-${team ?? game ?? 'x'}`}>{label}</label>
      <div className="flex flex-wrap gap-2">
        <input autoComplete="email" className="min-h-11 min-w-0 flex-1 basis-56 rounded-pill border border-rule-strong bg-surface px-4 text-base text-ink" id={`su-${kind}-${team ?? game ?? 'x'}`} inputMode="email" name="email" placeholder="you@example.org" required type="email" />
        <Button disabled={pending} type="submit" variant={onDark ? 'onDark' : 'action'}>{pending ? 'Sending…' : button}</Button>
      </div>
      {state.status === 'error' && <p className={`m-0 text-[0.875rem] font-semibold ${onDark ? 'text-wuwf-lime' : 'text-warning-fg'}`} role="alert">{state.message}</p>}
      {note && <p className={`m-0 text-xs ${onDark ? 'text-surface-dark-text' : 'text-ink-3'}`}>{note}</p>}
    </form>
  )
}
