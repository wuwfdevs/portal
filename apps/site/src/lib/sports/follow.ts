/**
 * Following a team (WUWF Sports). A follow belongs to a signed-in reader's account (`audience-profiles.followedTeams`), so it is the same on every device and is gone when
 * the reader removes it; a signed-out visitor is asked to sign in, never given a button that remembers in the browser. All it does today is show "My teams" on the Sports
 * score strip and list the teams on the reader's account page: there are no emails or alerts, and the page says so. Pure rules here; the database is in `follow-store.ts`.
 */
export const MAX_FOLLOWED = 30

/** The stored value as a clean list of known team slugs: anything else (a hand edit, a team that no longer exists) is dropped, and nothing repeats. */
export function cleanFollowed(value: unknown, known: ReadonlySet<string>): string[] {
  if (!Array.isArray(value)) return []
  const out: string[] = []
  for (const v of value) if (typeof v === 'string' && known.has(v) && !out.includes(v)) out.push(v)
  return out.slice(0, MAX_FOLLOWED)
}

/** The list after following or unfollowing `slug`; a slug that is not a known team changes nothing. */
export function toggleFollowed(current: readonly string[], slug: string, known: ReadonlySet<string>): string[] {
  if (!known.has(slug)) return [...current]
  return current.includes(slug) ? current.filter((s) => s !== slug) : [...current, slug].slice(0, MAX_FOLLOWED)
}

/** Where a signed-out visitor goes to follow a team: the sign-in page, returning to the team's page. */
export const signInToFollowHref = (teamSlug: string): string => `/account/sign-in?next=${encodeURIComponent(`/sports/${teamSlug}`)}`
