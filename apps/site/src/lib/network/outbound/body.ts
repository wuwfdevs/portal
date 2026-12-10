import { NOTE_LABELS, storyNotes, type StoryNote } from '../../corrections'
import type { OutboundPicture } from './types'

/**
 * A story body (Lexical JSON) as a list of portable parts, for CDS (`CDS-DISTRIBUTION.md`, section 5: "portable first, richer on wuwf.org").
 * Pure: no Payload, no React, no network.
 *
 * Text becomes HTML built here from the node tree, never from stored HTML: paragraphs, headings, lists, quotes and a rule, with bold, italic,
 * underline, strike, code, sub and superscript, and links. Anything another station cannot draw (a video, an embed, a chart, a widget, a
 * gallery beyond its first picture) becomes a sentence with a link to the story on wuwf.org, so the network never limits what the site can do.
 * Station asks (listening, banners, link lines) are left out. Corrections leave the layout and go to `corrections`.
 */

export type BodyPart =
  | { kind: 'text'; html: string }
  | { kind: 'html'; html: string }
  | { kind: 'image'; picture: OutboundPicture }

export type BodyResult = {
  parts: BodyPart[]
  /** Words of text a reader gets in CDS (NPR's Local Headlines asks for at least 200). */
  wordCount: number
  notes: StoryNote[]
  /** Block types that were turned into a link back, or left out, for the report. */
  degraded: string[]
}

export type BodyOptions = {
  /** The story's own address on wuwf.org (absolute). Things that cannot travel link here. */
  canonicalUrl: string
  /** The site, for making a relative link absolute. */
  siteOrigin: string
  /** A populated `media` record as a picture, or null (a bare id, a deleted picture). */
  toPicture: (media: unknown) => OutboundPicture | null
  /** Sanitizes preserved Grove HTML (`lib/sanitize.ts`); injected so this file stays free of the sanitizer's dependency. */
  sanitizeHtml: (html: string) => string
}

type Node = { type?: unknown; children?: unknown; [k: string]: unknown }

const isNode = (v: unknown): v is Node => typeof v === 'object' && v !== null

export const escapeHtml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// Lexical's text format bits.
const FORMATS: [number, string][] = [
  [1, 'strong'],
  [2, 'em'],
  [4, 's'],
  [8, 'u'],
  [16, 'code'],
  [32, 'sub'],
  [64, 'sup'],
]

/** A link's address made absolute and checked: http(s) or mailto only. Anything else is dropped (the words stay). */
export function safeLinkHref(raw: unknown, siteOrigin: string): string | null {
  if (typeof raw !== 'string') return null
  const value = raw.trim()
  if (!value) return null
  if (/^mailto:[^\s<>"]+$/i.test(value)) return value
  try {
    const url = new URL(value, `${siteOrigin}/`)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null
  } catch {
    return null
  }
}

function linkHref(node: Node, siteOrigin: string): string | null {
  const fields = isNode(node.fields) ? node.fields : {}
  if (fields.linkType === 'internal') {
    const doc = isNode(fields.doc) ? fields.doc : null
    const value = doc && isNode(doc.value) ? doc.value : null
    const path = value && typeof value.path === 'string' ? value.path : null
    return path ? safeLinkHref(path, siteOrigin) : null
  }
  return safeLinkHref(fields.url ?? node.url, siteOrigin)
}

function inline(children: unknown, siteOrigin: string): string {
  if (!Array.isArray(children)) return ''
  return children
    .map((child) => {
      if (!isNode(child)) return ''
      switch (child.type) {
        case 'text': {
          let html = escapeHtml(typeof child.text === 'string' ? child.text : '')
          const format = typeof child.format === 'number' ? child.format : 0
          for (const [bit, tag] of FORMATS) if (format & bit) html = `<${tag}>${html}</${tag}>`
          return html
        }
        case 'linebreak':
          return '<br>'
        case 'tab':
          return ' '
        case 'link':
        case 'autolink': {
          const inner = inline(child.children, siteOrigin)
          const href = linkHref(child, siteOrigin)
          return href ? `<a href="${escapeHtml(href)}">${inner}</a>` : inner
        }
        default:
          // An inline node we do not know (a mention, an inline block): keep its words if it has any.
          return inline(child.children, siteOrigin)
      }
    })
    .join('')
}

function listHtml(node: Node, siteOrigin: string): string {
  const tag = node.listType === 'number' || node.tag === 'ol' ? 'ol' : 'ul'
  const items = (Array.isArray(node.children) ? node.children : []).filter(isNode).map((item) => {
    const nested = (Array.isArray(item.children) ? item.children : []).filter(isNode)
    const words = inline(nested.filter((c) => c.type !== 'list'), siteOrigin)
    const sub = nested.filter((c) => c.type === 'list').map((c) => listHtml(c, siteOrigin)).join('')
    return `<li>${words}${sub}</li>`
  })
  return items.length ? `<${tag}>${items.join('')}</${tag}>` : ''
}

const linkBack = (sentence: string, canonicalUrl: string): string => `<p><em><a href="${escapeHtml(canonicalUrl)}">${escapeHtml(sentence)}</a></em></p>`

/** Plain words in a piece of HTML built here, for counting. */
export const wordsIn = (html: string): number => {
  const text = html.replace(/<[^>]*>/g, ' ').replace(/&[a-z#0-9]+;/gi, ' ')
  return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
}

export function bodyToParts(body: unknown, options: BodyOptions): BodyResult {
  const parts: BodyPart[] = []
  const degraded: string[] = []
  const root = isNode(body) && isNode(body.root) ? body.root : null
  const top = root && Array.isArray(root.children) ? root.children.filter(isNode) : []

  const text = (html: string) => {
    if (html.replace(/<[^>]*>/g, '').trim()) parts.push({ kind: 'text', html })
  }

  for (const node of top) {
    switch (node.type) {
      case 'paragraph':
        text(`<p>${inline(node.children, options.siteOrigin)}</p>`)
        break
      case 'heading': {
        const tag = typeof node.tag === 'string' && /^h[1-6]$/.test(node.tag) ? node.tag : 'h2'
        // A story's own title is its h1; a heading inside the body is at most an h2 elsewhere.
        const level = tag === 'h1' ? 'h2' : tag
        text(`<${level}>${inline(node.children, options.siteOrigin)}</${level}>`)
        break
      }
      case 'list':
        text(listHtml(node, options.siteOrigin))
        break
      case 'quote':
        text(`<blockquote><p>${inline(node.children, options.siteOrigin)}</p></blockquote>`)
        break
      case 'horizontalrule':
        break
      case 'upload': {
        const picture = node.relationTo === 'media' ? options.toPicture(node.value) : null
        if (picture) parts.push({ kind: 'image', picture })
        break
      }
      case 'block':
        block(isNode(node.fields) ? node.fields : {}, options, parts, degraded)
        break
      default:
        // An unknown top-level node: keep its words, never drop them silently.
        text(`<p>${inline(node.children, options.siteOrigin)}</p>`)
    }
  }

  const wordCount = parts.reduce((n, p) => n + (p.kind === 'image' ? 0 : wordsIn(p.html)), 0)
  return { parts, wordCount, notes: storyNotes(body), degraded }
}

function block(fields: Node, options: BodyOptions, parts: BodyPart[], degraded: string[]): void {
  const type = typeof fields.blockType === 'string' ? fields.blockType : 'unknown'
  switch (type) {
    case 'mediaBlock': {
      const picture = options.toPicture(fields.media)
      if (picture) {
        const altText = typeof fields.altText === 'string' && fields.altText.trim() ? fields.altText.trim() : picture.alt
        const credit = typeof fields.credit === 'string' && fields.credit.trim() ? fields.credit.trim() : picture.credit
        parts.push({ kind: 'image', picture: { ...picture, alt: altText, credit } })
      }
      return
    }
    case 'gallery': {
      const images = Array.isArray(fields.images) ? fields.images.filter(isNode) : []
      const first = images.map((slide) => options.toPicture(slide.image)).find(Boolean)
      if (first) parts.push({ kind: 'image', picture: first })
      if (images.length > 1) {
        parts.push({ kind: 'text', html: linkBack(`See all ${images.length} photos at wuwf.org`, options.canonicalUrl) })
        degraded.push(type)
      }
      return
    }
    case 'pullQuote': {
      const quote = typeof fields.text === 'string' ? fields.text.trim() : ''
      if (!quote) return
      const who = typeof fields.attribution === 'string' && fields.attribution.trim() ? `<p>${escapeHtml(fields.attribution.trim())}</p>` : ''
      parts.push({ kind: 'text', html: `<blockquote><p>${escapeHtml(quote)}</p>${who}</blockquote>` })
      return
    }
    case 'legacyHtml': {
      const html = typeof fields.html === 'string' ? options.sanitizeHtml(fields.html).trim() : ''
      if (html) parts.push({ kind: 'html', html })
      return
    }
    case 'code': {
      const code = typeof fields.code === 'string' ? fields.code : ''
      if (code.trim()) parts.push({ kind: 'text', html: `<pre><code>${escapeHtml(code)}</code></pre>` })
      return
    }
    case 'audioPlayer':
      parts.push({ kind: 'text', html: linkBack('Listen at wuwf.org', options.canonicalUrl) })
      degraded.push(type)
      return
    case 'videoPlayer':
      parts.push({ kind: 'text', html: linkBack('Watch the video at wuwf.org', options.canonicalUrl) })
      degraded.push(type)
      return
    case 'embed':
    case 'dataViz':
    case 'widget':
      parts.push({ kind: 'text', html: linkBack('See the interactive version at wuwf.org', options.canonicalUrl) })
      degraded.push(type)
      return
    case 'correction':
      // Sent as the document's corrections, not in the layout.
      return
    default:
      // listeningAsk, banner, linkLine: the station's own asks and furniture, which mean nothing on another station's page.
      degraded.push(type)
  }
}

export const noteText = (note: StoryNote): string => `${NOTE_LABELS[note.kind]}: ${note.text}`
