'use server'

import { redirect } from 'next/navigation'

import { getServerSideURL } from '@/utilities/getURL'
import { mailer } from '@/lib/email/mailer'
import { loadGame, loadTeams } from '@/lib/sports/load'
import { confirmMail } from '@/lib/sports/signup-mail'
import { createSignup, settleSignup } from '@/lib/sports/signup-store'
import { cleanEmail, isKind } from '@/lib/sports/signups'

export type SignupState = { status: 'idle' | 'sent' | 'already' | 'error'; message: string }

/** Starts an email signup: checks the address, saves it unconfirmed, and sends the confirmation. Nothing is saved when the site cannot send email (the reader is told). */
export async function signUp(_prev: SignupState, form: FormData): Promise<SignupState> {
  const kind = form.get('kind')
  if (!isKind(kind)) return { status: 'error', message: 'Something went wrong. Please reload the page.' }
  if (cleanEmail(form.get('email')) === null) return { status: 'error', message: 'Enter an email address like name@example.org.' }
  if (!mailer().isConfigured()) return { status: 'error', message: 'Email is not set up on this site yet, so nothing was saved. Please try again later.' }

  let teamId: number | null = null
  let teamName: string | undefined
  let gameId: number | null = null
  const slug = form.get('team')
  if (kind === 'alerts' && typeof slug === 'string') {
    const t = (await loadTeams()).find((x) => x.slug === slug)
    teamId = t?.id ?? null
    teamName = t?.name
  }
  const gid = Number(form.get('game'))
  const game = kind === 'reminder' && Number.isInteger(gid) && gid > 0 ? await loadGame(gid) : null
  if (game) gameId = game.id

  const made = await createSignup({ email: form.get('email'), kind, teamId, gameId })
  if (!made.ok) return { status: 'error', message: made.reason === 'email' ? 'Enter an email address like name@example.org.' : 'That signup is not available.' }
  if (made.already) return { status: 'already', message: 'That address is already signed up.' }
  const sent = await mailer().send(confirmMail(getServerSideURL(), { kind, email: cleanEmail(form.get('email')) as string, token: made.token }, { teamName, game: game ?? undefined }))
  if (!sent.ok) return { status: 'error', message: 'We could not send the confirmation email. Please try again in a few minutes.' }
  return { status: 'sent', message: 'Check your email: we sent a link to confirm. Nothing else is sent until you do.' }
}

/** Confirms or ends a signup from the page the email links to (a button, so a mail scanner opening the link cannot do it). */
export async function settle(form: FormData): Promise<void> {
  const action = form.get('action') === 'unsubscribe' ? 'unsubscribe' : 'confirm'
  const done = await settleSignup(form.get('t'), action)
  redirect(`/sports/email/done?a=${done ? action : 'missing'}`)
}
