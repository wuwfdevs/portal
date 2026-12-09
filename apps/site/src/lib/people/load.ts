import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { getPayload } from 'payload'

import { creditedIds, peopleCards, type PersonCard } from './index'

/**
 * Everyone credited on a published WUWF story (`source: wuwf`; NPR and wire bylines are not WUWF's people), with their card. Read through
 * access control, cached an hour under `people-index` (a contributor's save refreshes it) and `posts-sitemap` (a story published or
 * unpublished does). A failed read throws and is not cached.
 */
export const loadPeopleIndex = unstable_cache(
  async (): Promise<PersonCard[]> => {
    const payload = await getPayload({ config })
    const posts = await payload.find({
      collection: 'posts',
      depth: 0,
      draft: false,
      overrideAccess: false,
      pagination: false,
      select: { contributors: true },
      where: { and: [{ source: { equals: 'wuwf' } }, { contributors: { exists: true } }] },
    })
    const credited = creditedIds(posts.docs)
    if (credited.size === 0) return []
    const people = await payload.find({
      collection: 'contributors',
      depth: 1,
      overrideAccess: false,
      pagination: false,
      select: { name: true, slug: true, title: true, initials: true, photo: true },
      where: { id: { in: [...credited] } },
    })
    return peopleCards(people.docs, credited)
  },
  ['people-index'],
  { tags: ['people-index', 'posts-sitemap'], revalidate: 3600 },
)
