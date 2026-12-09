import { describe, expect, it } from 'vitest'

import { TEMPLATE_SET_IDS } from '@/lib/page-sets/registry'

import { PREVIEW_FIELD, RECORD_COLLECTION, fellowshipAddressOf, recordAddress, retargetPreviewURL, templatePreviewPath } from './preview'

describe('template previews', () => {
  it('names a preview field and a collection for every template set', () => {
    for (const set of TEMPLATE_SET_IDS) {
      expect(PREVIEW_FIELD[set]).toMatch(/^preview[A-Z]/)
      expect(RECORD_COLLECTION[set]).toBeTruthy()
    }
  })

  it("gives each record its public address", () => {
    expect(recordAddress('section', { slug: 'local-news' })).toBe('/local-news')
    expect(recordAddress('topic', { slug: 'storms' })).toBe('/tags/storms')
    expect(recordAddress('person', { slug: 'dave-dunwoody' })).toBe('/people/dave-dunwoody')
    expect(recordAddress('fellowship', { slug: 'environment' })).toBe('/fellowships/environment')
    expect(recordAddress('show', { path: '/shows/unearthing-florida' })).toBe('/shows/unearthing-florida')
  })

  it('gives no address to a record that has none', () => {
    expect(recordAddress('section', { slug: null })).toBeNull()
    expect(recordAddress('topic', {})).toBeNull()
    expect(recordAddress('show', { path: null })).toBeNull()
    expect(recordAddress('show', { path: '/' })).toBeNull()
    expect(recordAddress('show', { slug: 'a-show' })).toBeNull()
  })

  it("previews a page at its draft address followed by the record's", () => {
    expect(templatePreviewPath(12, '/local-news')).toBe('/_draft/pages/12/local-news')
    expect(templatePreviewPath('7', '/shows/x')).toBe('/_draft/pages/7/shows/x')
  })

  it("reads a fellowship's slug and page from its address", () => {
    expect(fellowshipAddressOf(['fellowships', 'environment'])).toEqual({ slug: 'environment', page: 1 })
    expect(fellowshipAddressOf(['fellowships', 'environment', 'page', '2'])).toEqual({ slug: 'environment', page: 2 })
    expect(fellowshipAddressOf(['fellowships'])).toBeNull()
    expect(fellowshipAddressOf(['shows', 'x'])).toBeNull()
    expect(fellowshipAddressOf(['fellowships', 'a', 'b'])).toBeNull()
    expect(fellowshipAddressOf(['fellowships', 'a', 'page', '1'])).toBeNull()
  })

  it('moves an open preview link to another record, keeping its secret and its form', () => {
    const rel = '/next/preview?path=%2F_draft%2Fpages%2F50%2Flocal-news&previewSecret=s3&on=Local+News'
    const moved = retargetPreviewURL(rel, '/_draft/pages/50/tags/storms', 'Storms')!
    const q = new URL(moved, 'http://x').searchParams
    expect(moved.startsWith('/next/preview?')).toBe(true)
    expect(q.get('path')).toBe('/_draft/pages/50/tags/storms')
    expect(q.get('previewSecret')).toBe('s3')
    expect(q.get('on')).toBe('Storms')
    expect(retargetPreviewURL(`http://localhost:3100${rel}`, '/_draft/pages/50/a b', 'A')).toMatch(/^http:\/\/localhost:3100\/next\/preview\?path=%2F_draft%2Fpages%2F50%2Fa%2520b/)
    expect(retargetPreviewURL('/somewhere', '/x', 'X')).toBeNull()
  })
})
