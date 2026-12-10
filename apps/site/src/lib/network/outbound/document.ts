import { toRfc3339 } from '../poll'
import { bodyToParts, noteText, type BodyOptions, type BodyResult } from './body'
import type { OutboundAudio, OutboundConfig, OutboundPicture, OutboundStory } from './types'

/**
 * A WUWF story as a CDS document (`CDS-DISTRIBUTION.md`, section 5). Pure. The shape follows NPR's profile schemas (vendored in `schemas/`,
 * checked in `document.test.ts`) and NPR's docs, read 2026-12-10:
 *  - `owners`, `brandings` and `authorizedOrgServiceIds` are WUWF's service, so the credit reads as WUWF and only our key can change it;
 *  - every date is RFC3339 in UTC;
 *  - the lead picture carries separate `image-wide` and `image-square` enclosures (Local Headlines);
 *  - audio has the `primary` rel, `isStreamable` false (true is for live audio only) and a MIME type from NPR's list (the listening mix);
 *  - collection 319418027 offers the story to Local Headlines and the mix; 500549367 is "NPR One Prioritized Local Stories".
 * A picture or file other stations may not republish goes out as a restricted asset: the story travels, the picture does not.
 */

export const NPR_APPS_COLLECTION = '319418027'
export const NPR_APPS_FEATURED_COLLECTION = '500549367'
export const DEFAULT_RECOMMEND_DAYS = 7

/** The audio types NPR's app accepts (tutorial "Adding content to NPR Apps"). */
export const NPR_AUDIO_TYPES = ['audio/aac', 'audio/mpegurl', 'application/vnd.apple.mpegurl', 'audio/mp3', 'audio/mp4', 'audio/mpeg'] as const

/** A stored MIME type as one NPR accepts, or the stored one unchanged when there is no equivalent (a WAV: sent, but the app will not play it). */
export function nprAudioType(mime: string | null): string | null {
  if (!mime) return null
  const m = mime.toLowerCase().split(';')[0].trim()
  if ((NPR_AUDIO_TYPES as readonly string[]).includes(m)) return m
  if (m === 'audio/x-m4a' || m === 'audio/m4a' || m === 'audio/x-mp4') return 'audio/mp4'
  if (m === 'audio/x-mpeg' || m === 'audio/x-mp3') return 'audio/mpeg'
  if (m === 'audio/x-mpegurl') return 'audio/mpegurl'
  return m
}

export const isNprAudioType = (mime: string | null): boolean => {
  const t = nprAudioType(mime)
  return t !== null && (NPR_AUDIO_TYPES as readonly string[]).includes(t)
}

/** A document prefix is lowercase letters and digits, starting with a letter (NPR's document id pattern). */
export const isDocumentPrefix = (value: string): boolean => /^[a-z][a-z0-9]*$/.test(value)

/** The id a story is written under: the one it already has, else `<prefix>-<story id>`. */
export function documentIdFor(story: Pick<OutboundStory, 'id' | 'cdsId'>, config: Pick<OutboundConfig, 'documentPrefix'>): string {
  if (story.cdsId) return story.cdsId
  if (!isDocumentPrefix(config.documentPrefix)) throw new Error('The document prefix must be lowercase letters and digits, such as wuwf.')
  return `${config.documentPrefix}-${String(story.id).toLowerCase()}`
}

const utc = (iso: string | null | undefined): string | null => {
  if (!iso) return null
  const t = Date.parse(iso)
  return Number.isFinite(t) ? toRfc3339(new Date(t)) : null
}

/** When NPR should stop recommending the story: the editor's date, else publish time plus seven days. */
export function recommendUntil(story: Pick<OutboundStory, 'publishedAt' | 'distribution'>): string | null {
  const chosen = utc(story.distribution.recommendUntil)
  if (chosen) return chosen
  const published = story.publishedAt ? Date.parse(story.publishedAt) : NaN
  return Number.isFinite(published) ? toRfc3339(new Date(published + DEFAULT_RECOMMEND_DAYS * 86_400_000)) : null
}

const plain = (s: string | null | undefined): string | null => {
  const t = (s ?? '').replace(/\s+/g, ' ').trim()
  return t ? t : null
}

/** The story's teaser: the dek, else the description. */
export const teaserOf = (story: Pick<OutboundStory, 'dek' | 'description'>): string | null => plain(story.dek) ?? plain(story.description)

const profile = (name: string, rel?: 'type' | 'interface') => (rel ? { href: `/v1/profiles/${name}`, rels: [rel] } : { href: `/v1/profiles/${name}` })
const assetProfiles = (name: string) => [profile(name, 'type'), profile('document')]
const assetLink = (id: string, rels?: string[]) => (rels && rels.length ? { href: `#/assets/${id}`, rels } : { href: `#/assets/${id}` })

export const serviceHref = (config: Pick<OutboundConfig, 'organizationApi' | 'serviceId'>): string =>
  `${config.organizationApi.replace(/\/+$/, '')}/v4/services/${config.serviceId}`

export const canonicalUrlOf = (story: Pick<OutboundStory, 'path'>, config: Pick<OutboundConfig, 'siteOrigin'>): string | null =>
  story.path && story.path.startsWith('/') ? `${config.siteOrigin.replace(/\/+$/, '')}${story.path}` : null

type Json = Record<string, unknown>

function restrictedUnlessCleared(rights: OutboundPicture['rights'], serviceId: string): Json {
  return rights === 'yes' ? {} : { isRestrictedToAuthorizedOrgServiceIds: true, authorizedOrgServiceIds: [serviceId] }
}

function imageAsset(id: string, picture: OutboundPicture, lead: boolean, serviceId: string): Json | null {
  const enclosures: Json[] = []
  const add = (crop: OutboundPicture['crops']['standard'], rels: string[]) => {
    if (!crop) return
    enclosures.push({
      href: crop.url,
      rels,
      ...(crop.mimeType ? { type: crop.mimeType } : {}),
      ...(crop.width ? { width: crop.width } : {}),
      ...(crop.height ? { height: crop.height } : {}),
    })
  }
  add(picture.crops.standard, lead ? ['primary', 'image-standard'] : ['primary'])
  if (lead) {
    add(picture.crops.wide, ['image-wide'])
    add(picture.crops.square, ['image-square'])
  }
  if (enclosures.length === 0) return null
  return {
    id,
    profiles: assetProfiles('image'),
    enclosures,
    ...(plain(picture.alt) ? { altText: plain(picture.alt) } : {}),
    ...(plain(picture.caption) ? { caption: plain(picture.caption) } : {}),
    ...(plain(picture.credit) ? { producer: plain(picture.credit) } : {}),
    ...(plain(picture.source) ? { provider: plain(picture.source) } : {}),
    ...restrictedUnlessCleared(picture.rights, serviceId),
  }
}

function audioAsset(id: string, audio: OutboundAudio, title: string, serviceId: string): Json {
  const type = nprAudioType(audio.mimeType)
  return {
    id,
    profiles: assetProfiles('audio'),
    title,
    enclosures: [{ href: audio.url, ...(type ? { type } : {}), ...(audio.fileSize && audio.fileSize > 0 ? { fileSize: audio.fileSize } : {}) }],
    ...(audio.durationSeconds && audio.durationSeconds > 0 ? { duration: Math.round(audio.durationSeconds) } : {}),
    isAvailable: true,
    isDownloadable: true,
    isEmbeddable: false,
    isStreamable: false,
    ...restrictedUnlessCleared(audio.rights, serviceId),
  }
}

export type BuiltDocument = {
  id: string
  document: Json
  body: BodyResult
  /** Things an editor may want to know, in plain words (nothing here stops the send). */
  notes: string[]
}

export type BuildOptions = Pick<BodyOptions, 'toPicture' | 'sanitizeHtml'>

export function buildDocument(story: OutboundStory, config: OutboundConfig, options: BuildOptions): BuiltDocument {
  const id = documentIdFor(story, config)
  const canonicalUrl = canonicalUrlOf(story, config)
  if (!canonicalUrl) throw new Error('The story has no address, so it has no canonical page.')
  const body = bodyToParts(story.body, { canonicalUrl, siteOrigin: config.siteOrigin, ...options })
  const notes: string[] = []
  const service = serviceHref(config)
  const assets: Record<string, Json> = {}
  const layout: Json[] = []
  const images: Json[] = []
  const profiles: Json[] = [profile('story', 'type'), profile('publishable', 'interface'), profile('document'), profile('renderable', 'interface'), profile('buildout', 'interface')]

  // The lead picture first: its asset carries the crops NPR's placements read.
  if (story.lead) {
    const assetId = `${id}-image-${String(story.lead.id).toLowerCase()}`
    const asset = imageAsset(assetId, story.lead, true, config.serviceId)
    if (asset) {
      assets[assetId] = asset
      images.push(assetLink(assetId, ['primary']))
      if (story.lead.rights !== 'yes') notes.push('The lead picture goes out restricted: other stations will not receive it.')
    }
  }

  let n = 0
  for (const part of body.parts) {
    if (part.kind === 'image') {
      const assetId = `${id}-image-${String(part.picture.id).toLowerCase()}`
      if (!assets[assetId]) {
        const asset = imageAsset(assetId, part.picture, false, config.serviceId)
        if (!asset) continue
        assets[assetId] = asset
        images.push(assetLink(assetId))
      }
      layout.push(assetLink(assetId))
      continue
    }
    n += 1
    const assetId = `${id}-${n}`
    assets[assetId] = part.kind === 'text' ? { id: assetId, profiles: assetProfiles('text'), text: part.html } : { id: assetId, profiles: assetProfiles('html-block'), html: part.html }
    layout.push(assetLink(assetId))
  }

  // A story carried by its audio or picture alone still needs a layout (the `buildout` profile): one line pointing to the story.
  if (layout.length === 0) {
    const assetId = `${id}-1`
    assets[assetId] = { id: assetId, profiles: assetProfiles('text'), text: `<p><a href="${canonicalUrl}">${story.format === 'audio' ? 'Listen' : 'Read'} at wuwf.org</a></p>` }
    layout.push(assetLink(assetId))
  }

  const bylines = story.bylines.map(plain).filter((b): b is string => Boolean(b))
  const bylineLinks = bylines.map((name, i) => {
    const assetId = `${id}-byline-${i + 1}`
    assets[assetId] = { id: assetId, profiles: assetProfiles('byline'), name }
    return assetLink(assetId)
  })

  let audioLinks: Json[] = []
  if (story.audio && !story.audio.membersOnly) {
    const assetId = `${id}-audio-${String(story.audio.id).toLowerCase()}`
    assets[assetId] = audioAsset(assetId, story.audio, story.title, config.serviceId)
    audioLinks = [assetLink(assetId, ['headline', 'primary'])]
    profiles.push(profile('has-audio', 'interface'), profile('listenable', 'interface'))
    if (story.audio.rights !== 'yes') notes.push('The audio goes out restricted: other stations and the NPR app will not play it.')
  }
  if (images.length) profiles.push(profile('has-images', 'interface'))

  const correctionLinks = body.notes.map((note, i) => {
    const assetId = `${id}-correction-${i + 1}`
    assets[assetId] = { id: assetId, profiles: assetProfiles('correction'), text: noteText(note), dateTime: utc(note.date) ?? note.date }
    return assetLink(assetId)
  })
  if (correctionLinks.length) profiles.push(profile('has-corrections', 'interface'))

  const collections: Json[] = []
  if (story.distribution.offerToNprApps) collections.push({ href: `/v1/documents/${NPR_APPS_COLLECTION}`, rels: ['collection'] })
  if (story.distribution.featureInNprApps) collections.push({ href: `/v1/documents/${NPR_APPS_FEATURED_COLLECTION}`, rels: ['collection'] })

  const teaser = teaserOf(story)
  const published = utc(story.publishedAt)
  const modified = utc(story.editorialModifiedAt) ?? published
  const until = recommendUntil(story)

  const document: Json = {
    id,
    profiles,
    title: story.title.trim(),
    ...(teaser ? { teaser } : {}),
    owners: [{ href: service }],
    brandings: [{ href: service }],
    authorizedOrgServiceIds: [config.serviceId],
    webPages: [{ href: canonicalUrl, rels: ['canonical'] }],
    ...(published ? { publishDateTime: published } : {}),
    ...(modified ? { editorialLastModifiedDateTime: modified } : {}),
    ...(until ? { recommendUntilDateTime: until } : {}),
    ...(bylineLinks.length ? { bylines: bylineLinks } : {}),
    ...(collections.length ? { collections } : {}),
    ...(images.length ? { images } : {}),
    ...(audioLinks.length ? { audio: audioLinks } : {}),
    ...(correctionLinks.length ? { corrections: correctionLinks } : {}),
    layout,
    assets,
  }
  if (body.degraded.length) notes.push(`Not sent as on wuwf.org (linked back instead, or left out): ${[...new Set(body.degraded)].join(', ')}.`)
  return { id, document, body, notes }
}
