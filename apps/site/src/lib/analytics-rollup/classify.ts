// How the rollup sorts visits into the Analytics screens' breakdowns: where a visit came from, which device, which region, how often the
// visitor comes, how long a story is and what form it takes. Pure; the lists are here so changing one is one commit (`ANALYTICS.md`, "Rollup").

// ── Source ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const SOURCES = ['search', 'social', 'ai', 'direct', 'email', 'internal', 'links'] as const
export type SourceCategory = (typeof SOURCES)[number]

/** Search engines, by the end of their domain (PostHog's `$referring_domain` is the referrer's host). */
const SEARCH = ['google.', 'bing.com', 'duckduckgo.com', 'yahoo.com', 'search.yahoo', 'ecosia.org', 'baidu.com', 'yandex.', 'search.brave.com', 'startpage.com', 'kagi.com', 'news.google.com']
/** Social networks and their link shorteners and in-app browsers. */
const SOCIAL = [
  'facebook.com', 'fb.com', 'fb.me', 'm.facebook.com', 'l.facebook.com', 'lm.facebook.com', 'instagram.com', 'l.instagram.com', 'threads.net', 'threads.com',
  't.co', 'twitter.com', 'x.com', 'linkedin.com', 'lnkd.in', 'reddit.com', 'bsky.app', 'nextdoor.com', 'youtube.com', 'tiktok.com', 'pinterest.com', 'mastodon.social',
]
/** AI assistants and answer engines that link to their sources. Before search: gemini.google.com is Google, but it is not a search page. */
const AI = ['chatgpt.com', 'chat.openai.com', 'perplexity.ai', 'claude.ai', 'gemini.google.com', 'copilot.microsoft.com', 'you.com', 'phind.com', 'meta.ai', 'grok.com']
/** Webmail and newsletter tools, when a link arrives without campaign tags. */
const EMAIL = ['mail.google.com', 'outlook.live.com', 'outlook.office.com', 'mail.yahoo.com', 'mailchi.mp', 'list-manage.com', 'constantcontact.com', 'beehiiv.com']
/** The station's own sites: a visit that arrives from one of these is internal. */
export const OWN_DOMAINS = ['wuwf.org', 'www.wuwf.org']

const endsWithAny = (host: string, list: readonly string[]) => list.some((d) => (d.endsWith('.') ? host.includes(d) : host === d || host.endsWith(`.${d}`)))

/**
 * A visit's source from its first page view's referring domain and campaign tags. A tagged medium wins (an email or a social campaign keeps its
 * channel even when the browser hides the referrer); then the referrer's host; no referrer is direct.
 */
export function sourceOf(referringDomain: string | null | undefined, utmMedium?: string | null, utmSource?: string | null): SourceCategory {
  const medium = (utmMedium ?? '').trim().toLowerCase()
  if (/^(e-?mail|newsletter)$/.test(medium)) return 'email'
  if (/^(social|social-media|sm|paid-social)$/.test(medium)) return 'social'
  if (/^(organic|cpc|search|paid-search)$/.test(medium)) return 'search'
  const source = (utmSource ?? '').trim().toLowerCase()
  if (source === 'newsletter') return 'email'
  // ChatGPT and Perplexity tag their links (`utm_source=chatgpt.com`), and their app sends no referrer.
  if (source && endsWithAny(source, AI)) return 'ai'
  const host = (referringDomain ?? '').trim().toLowerCase().replace(/^www\./, '')
  if (!host || host === '$direct') return 'direct'
  if (endsWithAny(host, OWN_DOMAINS.map((d) => d.replace(/^www\./, ''))) || host.endsWith('.vercel.app')) return 'internal'
  // Webmail first: mail.google.com is Google, but a visit from it is an email.
  if (endsWithAny(host, EMAIL)) return 'email'
  if (endsWithAny(host, AI)) return 'ai'
  if (endsWithAny(host, SEARCH)) return 'search'
  if (endsWithAny(host, SOCIAL)) return 'social'
  return 'links'
}

/** Social networks a visit to the donation form is named by, by the end of the referrer's host (or the campaign's `utm_source`). */
const NETWORKS: { name: string; hosts: readonly string[] }[] = [
  { name: 'facebook', hosts: ['facebook.com', 'fb.com', 'fb.me', 'm.facebook.com', 'l.facebook.com', 'lm.facebook.com', 'facebook'] },
  { name: 'instagram', hosts: ['instagram.com', 'l.instagram.com', 'instagram'] },
  { name: 'threads', hosts: ['threads.net', 'threads.com', 'threads'] },
  { name: 'x', hosts: ['t.co', 'twitter.com', 'x.com', 'twitter'] },
  { name: 'linkedin', hosts: ['linkedin.com', 'lnkd.in', 'linkedin'] },
  { name: 'reddit', hosts: ['reddit.com', 'reddit'] },
  { name: 'bluesky', hosts: ['bsky.app', 'bluesky'] },
  { name: 'nextdoor', hosts: ['nextdoor.com', 'nextdoor'] },
  { name: 'youtube', hosts: ['youtube.com', 'youtube'] },
  { name: 'tiktok', hosts: ['tiktok.com', 'tiktok'] },
]
export const ARRIVAL_NETWORKS = NETWORKS.map((n) => n.name)

/**
 * How a visit arrived, named as the Support screen names it: a social network by name (`facebook`), a tagged station email as `newsletter`
 * (untagged webmail stays `email`), otherwise the source (`sourceOf`). Fixed words only.
 */
export function arrivalOf(referringDomain: string | null | undefined, utmMedium?: string | null, utmSource?: string | null): string {
  const source = sourceOf(referringDomain, utmMedium, utmSource)
  if (source === 'email') {
    const medium = (utmMedium ?? '').trim().toLowerCase()
    const tagged = /^(e-?mail|newsletter)$/.test(medium) || (utmSource ?? '').trim().toLowerCase() === 'newsletter'
    return tagged ? 'newsletter' : 'email'
  }
  if (source !== 'social') return source
  const host = (referringDomain ?? '').trim().toLowerCase().replace(/^www\./, '')
  const tag = (utmSource ?? '').trim().toLowerCase().replace(/^www\./, '')
  const network = NETWORKS.find((n) => (host && endsWithAny(host, n.hosts)) || (tag && endsWithAny(tag, n.hosts)))
  return network?.name ?? 'social'
}

// ── Device ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────

export const DEVICES = ['mobile', 'desktop', 'tablet', 'unknown'] as const
export type DeviceCategory = (typeof DEVICES)[number]

/** PostHog's `$device_type` (Mobile, Desktop, Tablet) as a fixed word. */
export function deviceOf(deviceType: string | null | undefined): DeviceCategory {
  const d = (deviceType ?? '').toLowerCase()
  return d === 'mobile' || d === 'desktop' || d === 'tablet' ? d : 'unknown'
}

// ── Region ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
//
// PostHog's GeoIP (MaxMind GeoLite2, from the address it receives) gives each event `$geoip_country_code`, `$geoip_subdivision_1_code` (the
// state, `FL`), `$geoip_subdivision_1_name` and `$geoip_city_name`. **It gives no county**, so the Pensacola area is a list of cities. GeoIP
// places a mobile visitor at their carrier's gateway, often Pensacola, Mobile or a city further away, so a region is approximate.

/** Cities in Escambia and Santa Rosa counties, as GeoIP names them: the Pensacola area. */
export const PENSACOLA_AREA_CITIES = [
  'Pensacola', 'Cantonment', 'Century', 'Molino', 'McDavid', 'Walnut Hill', 'Bellview', 'Brent', 'Ensley', 'Ferry Pass', 'Gonzalez', 'Goulding', 'Myrtle Grove',
  'Warrington', 'West Pensacola', 'Perdido Key', 'Pensacola Beach', 'Milton', 'Gulf Breeze', 'Pace', 'Navarre', 'Jay', 'Bagdad', 'Holley', 'Midway',
  'Allentown', 'Munson', 'Avalon', 'Tiger Point',
]
/** Cities in Okaloosa County, kept apart from the Pensacola area. */
export const OKALOOSA_CITIES = [
  'Fort Walton Beach', 'Destin', 'Niceville', 'Crestview', 'Valparaiso', 'Mary Esther', 'Shalimar', 'Cinco Bayou', 'Eglin AFB', 'Eglin Air Force Base', 'Hurlburt Field',
  'Baker', 'Laurel Hill', 'Ocean City', 'Wright', 'Lake Lorraine',
]

export const REGIONS = ['pensacola', 'okaloosa', 'florida', 'us', 'world', 'unknown'] as const
export type RegionCategory = (typeof REGIONS)[number]

const norm = (s: string) => s.trim().toLowerCase()
const PENSACOLA = new Set(PENSACOLA_AREA_CITIES.map(norm))
const OKALOOSA = new Set(OKALOOSA_CITIES.map(norm))

/** A region from GeoIP's country, state and city. A Florida city on neither list is elsewhere in Florida. */
export function regionOf(countryCode: string | null | undefined, subdivisionCode: string | null | undefined, city: string | null | undefined): RegionCategory {
  const country = (countryCode ?? '').trim().toUpperCase()
  if (!country) return 'unknown'
  if (country !== 'US') return 'world'
  const state = (subdivisionCode ?? '').trim().toUpperCase()
  if (state !== 'FL') return state ? 'us' : 'unknown'
  const c = norm(city ?? '')
  if (PENSACOLA.has(c)) return 'pensacola'
  if (OKALOOSA.has(c)) return 'okaloosa'
  return 'florida'
}

// ── Visitor frequency ────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
//
// By browser (PostHog's `distinct_id`; a reader who clears cookies or changes browser is new again), from the number of other days it was seen
// in the 30 days before the day: **new** none, **returning** 1 to 7, **loyal** 8 or more (about twice a week). Chartbeat's "loyal" is a visit on
// 8 of the last 16 days; ours is a looser, monthly rule, so loyal shares are not comparable with Chartbeat's.

export const FREQUENCIES = ['new', 'returning', 'loyal'] as const
export type FrequencyCategory = (typeof FREQUENCIES)[number]
export const LOYAL_DAYS = 8
export const FREQUENCY_WINDOW_DAYS = 30

export function frequencyOf(priorDays: number): FrequencyCategory {
  if (!(priorDays >= 1)) return 'new'
  return priorDays >= LOYAL_DAYS ? 'loyal' : 'returning'
}

// ── Story length and format (from the record, joined by content id) ──────────────────────────────────────────────────────────────────────

export const LENGTHS = ['short', 'medium', 'long', 'very_long', 'none'] as const
export type LengthCategory = (typeof LENGTHS)[number]

/** Words: short under 400, medium under 1,000, long under 2,000, very long from 2,000; `none` for a page with no story text (a show page, a clip, an episode with no body). */
export function lengthOf(words: number | null): LengthCategory {
  if (words === null || !(words > 0)) return 'none'
  if (words < 400) return 'short'
  if (words < 1000) return 'medium'
  return words < 2000 ? 'long' : 'very_long'
}

/**
 * A referring site's host for the Referrers list: lowercased, without `www.`, and only if it is a plain host name (letters, digits, dots and
 * dashes, at most 100 characters). Direct visits, the station's own sites and anything else are null: they are not referrers.
 */
export function referrerHostOf(referringDomain: string | null | undefined): string | null {
  const host = (referringDomain ?? '').trim().toLowerCase().replace(/^www\./, '')
  if (!host || host === '$direct' || host.length > 100 || !/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(host)) return null
  if (endsWithAny(host, OWN_DOMAINS.map((d) => d.replace(/^www\./, ''))) || host.endsWith('.vercel.app')) return null
  return host
}

/** How many referring sites a day keeps by name; the rest are added up as `other`. */
export const REFERRERS_KEPT = 50

export const FORMATS = ['text', 'audio', 'video', 'live', 'show', 'clip'] as const
export type FormatCategory = (typeof FORMATS)[number]

/** A story's `format` (web, audio, video, live) as the screens name it, or the kind of page for a show or a clip. */
export function formatOf(kind: 'post' | 'show' | 'clip', format: string | null | undefined): FormatCategory {
  if (kind !== 'post') return kind
  return format === 'audio' || format === 'video' || format === 'live' ? format : 'text'
}
