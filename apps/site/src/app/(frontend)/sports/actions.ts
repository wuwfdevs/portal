'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { signInToFollowHref } from '@/lib/sports/follow'
import { toggleFollow } from '@/lib/sports/follow-store'

/** Follow or unfollow a team. Nobody signed in goes to sign in and comes back to the team's page; nothing is stored for them. */
export async function followTeam(formData: FormData): Promise<void> {
  const slug = formData.get('team')
  if (typeof slug !== 'string' || !/^[a-z0-9-]{1,80}$/.test(slug)) return
  const ok = await toggleFollow(slug)
  if (!ok) redirect(signInToFollowHref(slug))
  revalidatePath(`/sports/${slug}`)
  revalidatePath('/sports')
  revalidatePath('/account')
}
