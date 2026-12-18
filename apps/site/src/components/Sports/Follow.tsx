import Link from 'next/link'
import React from 'react'

import { Button } from '@/components/Kit'
import { followTeam } from '@/app/(frontend)/sports/actions'
import { signInToFollowHref } from '@/lib/sports/follow'

/**
 * Follow a team. It needs a WUWF account: signed in, it saves the team to the reader's account (the same on every device) and says so; signed out, it is a link to sign in
 * and come back. It is not an alert (game-day emails are a separate signup on the team page): it fills "My teams" on the Sports score strip, and the button's note says that.
 */
export function FollowButton({ slug, name, signedIn, following }: { slug: string; name: string; signedIn: boolean; following: boolean }) {
  const note = 'max-w-56 text-xs text-ink-3'
  if (!signedIn) {
    return (
      <span className="flex flex-col gap-1">
        <Button href={signInToFollowHref(slug)} variant="primary">Follow this team</Button>
        <span className={note}>Sign in to follow. It saves the team to “My teams”.</span>
      </span>
    )
  }
  return (
    <form action={followTeam} className="flex flex-col gap-1">
      <input name="team" type="hidden" value={slug} />
      <Button type="submit" variant={following ? 'outline' : 'primary'}>{following ? 'Following · Unfollow' : 'Follow this team'}</Button>
      <span className={note}>{following ? `${name} is in “My teams”.` : 'Adds the team to “My teams”. For emails, use game-day alerts below.'}</span>
    </form>
  )
}

/** The reader's followed teams as a list for their account page, each with an unfollow button. */
export function FollowedTeamsList({ teams }: { teams: { slug: string; name: string }[] }) {
  if (teams.length === 0) return <p className="m-0 text-base text-ink-2">You are not following any teams. Follow one on its <Link href="/sports">WUWF Sports</Link> page.</p>
  return (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      {teams.map((t) => (
        <li className="flex items-center justify-between gap-3 border-t border-rule pt-2" key={t.slug}>
          <Link className="font-bold" href={`/sports/${t.slug}`}>{t.name}</Link>
          <form action={followTeam}>
            <input name="team" type="hidden" value={t.slug} />
            <Button type="submit" variant="outline">Unfollow</Button>
          </form>
        </li>
      ))}
    </ul>
  )
}
