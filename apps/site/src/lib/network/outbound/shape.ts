import { leadPicture } from '../../homepage/select'
import { isMediaRights, rightsFromCredit } from './rights'
import type { DistributionChoice, MediaRights, OutboundAudio, OutboundCrop, OutboundPicture, OutboundStory } from './types'

/**
 * A stored story (read through the Local API at depth 2) as the converter's input. Pure. A relation that came back as a bare id (a deleted
 * picture, a depth too shallow) is left out, never guessed.
 */

type Rec = Record<string, unknown>
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v)
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v.trim() : null)
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null)

/** A stored file address made absolute on the site. Already absolute (https) addresses are kept. */
export function absoluteUrl(url: unknown, siteOrigin: string): string | null {
  const u = str(url)
  if (!u) return null
  if (/^https:\/\//i.test(u)) return u
  if (u.startsWith('/')) return `${siteOrigin.replace(/\/+$/, '')}${u}`
  return null
}

/** The words of a rich-text value, for a caption. */
export function plainText(value: unknown): string | null {
  const out: string[] = []
  const walk = (n: unknown): void => {
    if (!isRec(n)) return
    if (n.type === 'text' && typeof n.text === 'string') out.push(n.text)
    if (isRec(n.root)) walk(n.root)
    if (Array.isArray(n.children)) {
      n.children.forEach(walk)
      if (n.type === 'paragraph') out.push(' ')
    }
  }
  walk(value)
  const text = out.join('').replace(/\s+/g, ' ').trim()
  return text || null
}

const rights = (v: unknown, fallback: MediaRights): MediaRights => (isMediaRights(v) ? v : fallback)

function cropOf(media: Rec, size: string | null, siteOrigin: string): OutboundCrop | null {
  const source = size ? (isRec(media.sizes) && isRec(media.sizes[size]) ? media.sizes[size] : null) : media
  if (!source) return null
  const url = absoluteUrl(source.url, siteOrigin)
  if (!url) return null
  return { url, width: num(source.width), height: num(source.height), mimeType: str(source.mimeType) ?? str(media.mimeType) }
}

/** A populated `media` record as a picture. */
export function pictureOf(media: unknown, siteOrigin: string): OutboundPicture | null {
  if (!isRec(media) || media.id === undefined) return null
  const standard = cropOf(media, 'large', siteOrigin) ?? cropOf(media, null, siteOrigin)
  if (!standard) return null
  return {
    id: media.id as number | string,
    alt: str(media.alt),
    credit: str(media.credit),
    source: str(media.source),
    caption: plainText(media.caption),
    // A picture saved before the field existed has no answer: give it the one its credit would get now.
    rights: rights(media.rights, rightsFromCredit(str(media.credit), str(media.source))),
    crops: { standard, wide: cropOf(media, 'wide', siteOrigin), square: cropOf(media, 'squareLarge', siteOrigin) },
  }
}

export function audioOf(audio: unknown, siteOrigin: string): OutboundAudio | null {
  if (!isRec(audio) || audio.id === undefined) return null
  const url = absoluteUrl(audio.url, siteOrigin)
  if (!url) return null
  return {
    id: audio.id as number | string,
    url,
    mimeType: str(audio.mimeType),
    durationSeconds: num(audio.durationSeconds),
    fileSize: num(audio.filesize),
    membersOnly: audio.membersOnly === true,
    rights: rights(audio.rights, 'yes'),
  }
}

function distributionOf(v: unknown): DistributionChoice {
  const d = isRec(v) ? v : {}
  return {
    share: d.share === true,
    offerToNprApps: d.offerToNprApps === true,
    featureInNprApps: d.featureInNprApps === true,
    recommendUntil: str(d.recommendUntil),
    appeal: d.appeal === true,
  }
}

const sourceOf = (v: unknown): OutboundStory['source'] => (v === 'npr' || v === 'wire' ? v : 'wuwf')
const formatOf = (v: unknown): OutboundStory['format'] => (v === 'audio' || v === 'video' || v === 'live' ? v : 'web')

export function storyOf(post: unknown, options: { siteOrigin: string; cdsId: string | null }): OutboundStory {
  const p = isRec(post) ? post : {}
  const meta = isRec(p.meta) ? p.meta : {}
  const original = isRec(p.original) ? p.original : {}
  const identity = isRec(p.publishingIdentity) ? p.publishingIdentity : null
  const contributors = Array.isArray(p.contributors) ? p.contributors : []
  const lead = leadPicture(p as never)
  return {
    id: p.id as number | string,
    cdsId: options.cdsId,
    title: str(p.title) ?? '',
    dek: str(p.dek),
    description: str(meta.description),
    path: str(p.path),
    status: p._status === 'published' ? 'published' : 'draft',
    source: sourceOf(p.source),
    originalCdsId: str(original.cdsId),
    migrated: Boolean(isRec(p.legacy) && str(p.legacy.groveId)),
    membersOnly: p.membersOnly === true,
    format: formatOf(p.format),
    partner: identity?.kind === 'partner',
    publishedAt: str(p.publishedAt),
    editorialModifiedAt: str(p.editorialModifiedAt),
    bylines: contributors.map((c) => (isRec(c) ? str(c.name) : null)).filter((n): n is string => Boolean(n)),
    lead: lead ? pictureOf(lead, options.siteOrigin) : null,
    audio: audioOf(p.featuredAudio, options.siteOrigin),
    body: p.content,
    distribution: distributionOf(p.distribution),
  }
}
