import 'server-only'

import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { supabaseAudienceAuth } from '@/lib/audience/supabase'
import { recordSignIn } from '@/lib/audience/sign-in'

import { cleanFollowed, toggleFollowed } from './follow'
import { loadTeams } from './load'

export interface FollowState {
  signedIn: boolean
  /** The slugs of the teams the signed-in reader follows. Empty when signed out. */
  followed: string[]
}

const knownSlugs = async (): Promise<Set<string>> => new Set((await loadTeams()).map((t) => t.slug))

async function profileOf(userId: string) {
  const payload = await getPayload({ config: configPromise })
  const found = await payload.find({ collection: 'audience-profiles', where: { supabaseUserId: { equals: userId } }, limit: 1, depth: 0, overrideAccess: true, pagination: false })
  return { payload, profile: found.docs[0] ?? null }
}

/** Who is reading and which teams they follow. Never throws: a failure reads as signed out, so the page still draws. */
export async function loadFollowState(): Promise<FollowState> {
  try {
    const user = await supabaseAudienceAuth.currentUser()
    if (!user) return { signedIn: false, followed: [] }
    const { profile } = await profileOf(user.id)
    return { signedIn: true, followed: cleanFollowed(profile?.followedTeams, await knownSlugs()) }
  } catch {
    return { signedIn: false, followed: [] }
  }
}

/** Follows or unfollows a team for the signed-in reader. Returns false when nobody is signed in (nothing is stored). */
export async function toggleFollow(slug: string): Promise<boolean> {
  const user = await supabaseAudienceAuth.currentUser()
  if (!user) return false
  const known = await knownSlugs()
  const { payload, profile } = await profileOf(user.id)
  const current = cleanFollowed(profile?.followedTeams, known)
  const next = toggleFollowed(current, slug, known)
  const id = profile?.id ?? (await recordSignIn(payload, user, new Date())).id
  await payload.update({ collection: 'audience-profiles', id, data: { followedTeams: next } as never, overrideAccess: true, context: { disableRevalidate: true } })
  return true
}
