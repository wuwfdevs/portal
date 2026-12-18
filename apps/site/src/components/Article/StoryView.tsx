import configPromise from '@payload-config'
import Link from 'next/link'
import { getPayload } from 'payload'
import React, { cache } from 'react'

import type { Contributor, Media, Post } from '@/payload-types'

import { PlayAudioButton } from '@/components/ListenLive/PlayAudioButton'
import { storyTrackContent } from '@/lib/analytics/engagement'
import { trackFromAudio } from '@/lib/player/track'
import { Acknowledgment } from '@/components/Acknowledgment'
import { StoryRail } from '@/components/Sports/StoryRail'
import { Avatar, AuthorBox, Chip, MembershipAppeal, TopicLinks } from '@/components/Article/Parts'
import { Card } from '@/components/Card'
import { Eyebrow, SectionChip, SectionHeading } from '@/components/Kit'
import { TitledSection } from '@/components/TitledSection'
import { InlineUnit } from '@/components/Placements'
import { RelatedStories } from '@/components/Article/RelatedStories'
import { FeaturedMedia } from '@/components/Article/FeaturedMedia'
import { ThemedEpisodeView } from '@/components/Show/themed/ThemedEpisodeView'
import { showThemeOf } from '@/lib/shows/themes'
import { loadMembersListeningLevel } from '@/lib/shows/themed-load'
import { MembersOnlyPanel } from '@/components/Members/MembersOnlyPanel'
import { HubNav } from '@/components/SectionNav/HubNav'
import { LivePreviewListener } from '@/components/LivePreviewListener'
import { PayloadRedirects } from '@/components/PayloadRedirects'
import RichText from '@/components/RichText'
import { storyFactsOf } from '@/lib/embeddings/present'
import { loadRelatedStories } from '@/lib/embeddings/related'
import { resolveTuning } from '@/lib/embeddings/tuning'
import { formatLongDate } from '@/lib/format'
import { sectionOf } from '@/lib/homepage/story'
import { isVoyagerIdentity, VOYAGER_BADGE_LABEL } from '@/lib/voyager/identity'
import { jsonLdText } from '@/lib/live/jsonld'
import { storySchema, storySeoInputOf } from '@/lib/seo/meta'
import { readingMinutes } from '@/lib/reading'
import { loadStoryPlacements } from '@/lib/placements/load'
import { splitForBands } from '@/lib/placements/story'
import { getAcknowledgments } from '@/lib/underwriting/load'
import { framingForFormat } from '@/lib/listening/placement'
import { membershipAppealOf } from '@/lib/shared-text'
import { getCachedGlobal } from '@/utilities/getGlobals'
import { getServerSideURL } from '@/utilities/getURL'
import { cn } from '@/utilities/ui'

const named = <T extends object>(value: T | string | number | null | undefined): T | null =>
  value && typeof value === 'object' ? value : null

/** The story page (board 3). Rendered by the catch-all route for any path that belongs to a story. */
/** The story or episode for the acknowledgment event, by the same rule as the player's (`storyTrackContent`). */
function ackContent(post: Post) {
  const c = storyTrackContent(post)
  return c ? { id: c.content_id, kind: c.content_kind } : null
}

export async function StoryView({ post, draft, url }: { post: Post; draft: boolean; url: string }) {
  const fellowship = named(post.fellowship)
  const series = named(post.series)
  const production = named(post.production)
  const section = named(post.section)
  const sectionLabel = sectionOf({ section: post.section })
  const topics = (post.categories ?? []).map((c) => named(c)).filter((c): c is NonNullable<typeof c> => c !== null)
  const idOf = (v: unknown): number | null => (typeof v === 'number' ? v : v && typeof v === 'object' && typeof (v as { id?: unknown }).id === 'number' ? (v as { id: number }).id : null)
  const sportsRef = idOf(post.game) || idOf(post.team) ? { gameId: idOf(post.game), teamId: idOf(post.team) } : null
  const byline = (post.contributors ?? []).map((c) => named<Contributor>(c)).filter((c): c is Contributor => c !== null)

  // The story is read one level deep, which gives each author's name and bio but only the id of their photo. Their profile
  // page reads the person itself, so the photo is there; do the same here, so both show the same picture.
  const bylinePhotos = await loadBylinePhotos(byline)

  // Which funder lines this story carries comes from the agreement records, never from the story. Agreements are
  // not readable by the public (as a visitor, `fellowship.agreements` comes back as bare ids), so this goes through
  // the server-side loader, which sees them and hands back only the approved line to show.
  const payload = await getPayload({ config: configPromise })
  const acknowledgments = await getAcknowledgments(payload, post.id, 'article', new Date().toISOString())
  const settings = await getCachedGlobal('site-settings', 1)()
  const policy = named(settings?.independencePolicy)
  const independenceHref = policy?.slug ? `/${policy.slug}` : null
  const sharedText = await getCachedGlobal('shared-text', 0)()
  const hubHref = fellowship?.slug ? `/fellowships/${fellowship.slug}` : null

  const minutes = readingMinutes(post.content)
  const more = fellowship ? await queryMoreFrom(fellowship.id, post.id) : []
  // Stories close in meaning (story embeddings). A preview shows none: a draft has no vector to compare, and it must not change anything.
  const related = draft ? [] : await loadRelatedStories(post, new Date(), resolveTuning(settings))
  const featuredAudio = named(post.featuredAudio)
  // The story's own headline is already on the page, so the button carries only the length: no box, no repeated title.
  const featuredTrack = trackFromAudio(featuredAudio, { title: post.title, href: post.path, content: storyTrackContent(post) })
  const hasFeaturedMedia = Boolean(post.featuredMedia?.length)
  // A members-only story read by the public comes back without its body and audio (field access, fail closed).
  const locked = post.membersOnly !== false && post.content == null
  const level = locked ? await loadMembersListeningLevel() : null
  // The story template's band (`story.inline`): none in a live blog, a members-only story or one an editor ticked, and none in a preview. One after the opening paragraphs, and in a
  // long story a second further down, each drawn only when a placement runs for it.
  const placements = draft || locked ? { inline: [] } : await loadStoryPlacements({ ...post, format: post.format, membersOnly: post.membersOnly, noPlacements: post.noPlacements })
  const parts = placements.inline.length > 0 ? splitForBands(post.content, placements.inline.length) : null

  // An episode or Field Note of a themed show is shown in the show's own look (board 23).
  const showTheme = production?.kind === 'original' && production.path ? showThemeOf(production.theme) : null
  if (showTheme && production) {
    return (
      <>
        <script type="application/ld+json">{jsonLdText(storySchema(storySeoInputOf(post, getServerSideURL())))}</script>
        {draft && <LivePreviewListener />}
        <ThemedEpisodeView level={level} acknowledgments={acknowledgments.lines} independenceHref={independenceHref} post={post} show={production} theme={showTheme} url={url} />
      </>
    )
  }

  return (
    <article className="pb-16">
      <script type="application/ld+json">{jsonLdText(storySchema(storySeoInputOf(post, getServerSideURL())))}</script>
      <PayloadRedirects disableNotFound url={url} />
      {draft && <LivePreviewListener />}
      {/* A Voyager story is one of the hub's pages: it keeps the hub's strip. */}
      {isVoyagerIdentity(post.publishingIdentity) && <HubNav setId="voyager" url={url} />}

      <header className="container flex max-w-[52rem] flex-col gap-4 pt-8 md:pt-12">
        {sectionLabel && (
          // The story's section, as the boards' eyebrow: its colour's dot and its name, linked to the section's page when it has one.
          <p>
            <Eyebrow swatch={sectionLabel.swatch}>
              {section?.slug ? (
                <Link className="text-inherit hover:underline" href={`/${section.slug}`}>
                  {sectionLabel.title}
                </Link>
              ) : (
                sectionLabel.title
              )}
            </Eyebrow>
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          {isVoyagerIdentity(post.publishingIdentity) && <SectionChip label={VOYAGER_BADGE_LABEL} swatch="teal" />}
          {fellowship && <Chip href={hubHref ?? undefined} tone="teal">{fellowship.title} Fellowship</Chip>}
          {production && <Chip href={production.path ?? undefined} tone={production.path ? 'teal' : 'plain'}>{post.format === 'audio' ? 'Episode · ' : 'Show · '}{production.title}</Chip>}
          {series && <Chip>Series · {series.title}</Chip>}
        </div>

        <SectionHeading as="h1" className="text-4xl leading-tight tracking-tight md:text-5xl">{post.title}</SectionHeading>
        {post.dek && <p className="font-serif text-xl text-ink-2 md:text-2xl">{post.dek}</p>}

        <div className="flex items-center gap-4 pt-2">
          {byline[0] && <Avatar initials={byline[0].initials} name={byline[0].name} photo={bylinePhotos.get(byline[0].id)} />}
          <div className="flex flex-col text-sm text-ink-3">
            {byline.length > 0 && (
              <p>
                <span className="font-bold text-ink">
                  {byline.map((c, i) => (
                    <React.Fragment key={c.id}>
                      {i > 0 && (i === byline.length - 1 ? ' and ' : ', ')}
                      {c.slug ? (
                        <Link className="text-ink underline-offset-2 hover:text-wuwf-blue-700 hover:underline" href={`/people/${c.slug}`}>
                          {c.name}
                        </Link>
                      ) : (
                        c.name
                      )}
                    </React.Fragment>
                  ))}
                </span>
                {byline[0]?.title ? `, ${byline[0].title}` : ''}
              </p>
            )}
            <p>
              {formatLongDate(post.publishedAt)}
              {minutes > 0 && ` · ${minutes} min read`}
            </p>
          </div>
        </div>

        <Acknowledgment content={draft ? false : ackContent(post)} hubHref={hubHref} independenceHref={independenceHref} lines={acknowledgments.lines} />
      </header>

      {/* The audio version comes first, straight under the headline block, so a listener does not scroll past the picture to find it. */}
      {featuredTrack && (
        <div className="container mt-6 max-w-[52rem]">
          <PlayAudioButton track={featuredTrack} />
        </div>
      )}

      {hasFeaturedMedia && (
        <div className="container mt-8">
          <FeaturedMedia blocks={post.featuredMedia} />
        </div>
      )}

      <div className={sportsRef ? 'container mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,47.5rem)_minmax(0,19rem)] lg:justify-center' : 'container mt-8 flex flex-col gap-10'}>
        {locked ? (
          <div className="mx-auto w-full max-w-[47.5rem]">
            <MembersOnlyPanel isEpisode={post.format === 'audio'} level={level} memberHref={`/account/listen/${post.id}`} showHref={production?.path} showTitle={production?.title} supportHref="/support" />
          </div>
        ) : (
          // The body in the story's one centred column, with the bands the template draws between its paragraphs (`story.inline`). A story with none is the same column.
          <div className="mx-auto w-full max-w-[47.5rem]">
            {parts ? (
              parts.map((part, i) => (
                <React.Fragment key={i}>
                  {i > 0 && <InlineUnit tile={placements.inline[i - 1] ?? null} />}
                  <RichText className="w-full font-serif prose-p:text-xl prose-p:leading-relaxed" data={part} enableGutter={false} framing={framingForFormat(post.format)} />
                </React.Fragment>
              ))
            ) : (
              <RichText className="w-full font-serif prose-p:text-xl prose-p:leading-relaxed" data={post.content} framing={framingForFormat(post.format)} enableGutter={false} />
            )}
          </div>
        )}

        {sportsRef && (
          <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
            <StoryRail gameId={sportsRef.gameId} storyId={post.id} teamId={sportsRef.teamId} />
          </div>
        )}
        <div className="mx-auto flex w-full max-w-[47.5rem] flex-col gap-8 lg:col-start-1">
          {/* Topics are navigation, so they sit where the reader finishes the story, not as a stack of pills above the headline. */}
          <TopicLinks topics={topics} />
          {fellowship && (
            <section aria-labelledby="about-heading" className="flex flex-col gap-2 border-t border-rule pt-6">
              <h2 className="text-xs font-bold uppercase tracking-widest text-ink-3" id="about-heading">
                About this reporting
              </h2>
              <p className="text-base text-ink-2">
                This story is part of the {fellowship.title} Fellowship.
                {fellowship.summary ? ` ${fellowship.summary}` : ''} Edited by WUWF News.
              </p>
            </section>
          )}
          {byline.map((c) => (
            <AuthorBox contributor={c} key={c.id} photo={bylinePhotos.get(c.id)} />
          ))}
          <MembershipAppeal appeal={membershipAppealOf(sharedText?.membershipAppeal)} contentId={String(post.id)} surface="story" />
        </div>
      </div>

      {fellowship && more.length > 0 && (
        <TitledSection
          className="container mt-16"
          id="more-heading"
          more={hubHref ? { href: hubHref, label: 'Explore the project' } : null}
          title={`More from ${fellowship.title}`}
        >
          <div className="grid gap-6 gap-y-8 md:grid-cols-2 lg:grid-cols-4">
            {more.map((doc) => (
              <Card doc={doc} fixedImage key={doc.id} showCategories variant="editorial" />
            ))}
          </div>
        </TitledSection>
      )}

      <RelatedStories current={storyFactsOf(post)} stories={related} />
    </article>
  )
}

/** Each byline author's photo as a loaded media record, by contributor id; an author with no photo is left out. */
async function loadBylinePhotos(byline: Contributor[]): Promise<Map<Contributor['id'], Media>> {
  const photos = new Map<Contributor['id'], Media>()
  const needed = byline.filter((c) => c.photo != null && typeof c.photo !== 'object')
  for (const c of byline) if (c.photo && typeof c.photo === 'object') photos.set(c.id, c.photo)
  if (needed.length === 0) return photos
  const payload = await getPayload({ config: configPromise })
  const found = await payload.find({
    collection: 'contributors',
    depth: 1,
    limit: needed.length,
    overrideAccess: false,
    pagination: false,
    select: { photo: true },
    where: { id: { in: needed.map((c) => c.id) } },
  })
  for (const doc of found.docs) if (doc.photo && typeof doc.photo === 'object') photos.set(doc.id, doc.photo)
  return photos
}

const queryMoreFrom = cache(async (fellowshipId: string | number, exceptId: string | number) => {
  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({
    collection: 'posts',
    depth: 1,
    draft: false,
    limit: 4,
    overrideAccess: false,
    pagination: false,
    sort: '-publishedAt',
    select: { title: true, slug: true, path: true, section: true, categories: true, meta: true, publishingIdentity: true, featuredAudio: true },
    where: { and: [{ fellowship: { equals: fellowshipId } }, { id: { not_equals: exceptId } }] },
  })
  return result.docs
})
