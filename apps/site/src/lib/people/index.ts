// The people index (`/people`): everyone credited on a published WUWF story, as cards, sorted by surname. Pure.

import type { Contributor, Media } from '@/payload-types'

import { initialsOf } from '@/lib/format'

export interface PersonCard {
  id: number
  name: string
  slug: string
  title: string | null
  initials: string
  photo: Media | null
}

/** The surname a name sorts by: its last word, without a trailing "Jr." or similar. */
export function surnameOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  while (words.length > 1 && /^(jr|sr|ii|iii|iv)\.?,?$/i.test(words[words.length - 1]!)) words.pop()
  return (words[words.length - 1] ?? '').replace(/,$/, '')
}

const collator = new Intl.Collator('en', { sensitivity: 'base' })

/** The credited people with an address, as cards, by surname then full name. A person with no slug has no page and is left out. */
export function peopleCards(people: readonly Pick<Contributor, 'id' | 'name' | 'slug' | 'title' | 'initials' | 'photo'>[], credited: ReadonlySet<number>): PersonCard[] {
  return people
    .filter((p) => credited.has(p.id) && typeof p.slug === 'string' && p.slug !== '' && p.name.trim() !== '')
    .map((p) => ({
      id: p.id,
      name: p.name.trim(),
      slug: p.slug as string,
      title: p.title?.trim() || null,
      initials: p.initials?.trim() || initialsOf(p.name),
      photo: typeof p.photo === 'object' && p.photo ? p.photo : null,
    }))
    .sort((a, b) => collator.compare(surnameOf(a.name), surnameOf(b.name)) || collator.compare(a.name, b.name))
}

/** The ids credited on a page of stories (`posts.contributors`, read at depth 0: ids, or a populated record's id). */
export function creditedIds(posts: readonly { contributors?: unknown }[]): Set<number> {
  const out = new Set<number>()
  for (const post of posts) {
    for (const c of Array.isArray(post.contributors) ? post.contributors : []) {
      const id = typeof c === 'number' ? c : c && typeof c === 'object' && typeof (c as { id?: unknown }).id === 'number' ? (c as { id: number }).id : null
      if (id !== null) out.add(id)
    }
  }
  return out
}
