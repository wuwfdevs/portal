import React from 'react'

import type { Page } from '@/payload-types'

import { StandardPageView } from '@/components/Page/StandardPageView'
import { SectionsPageView } from '@/components/Page/SectionsPageView'

/** A standalone page. Rendered by the catch-all route for any path that belongs to a page, and for "/" (the home page). */
export function PageView({ page, draft, url }: { page: Partial<Pick<Page, 'template' | 'title' | 'summary' | 'body'>>; draft: boolean; url: string }) {
  // A page built from sections reads its record and its set's navigation, never the request.
  if (page.template === 'sections') return <SectionsPageView draft={draft} page={page as Parameters<typeof SectionsPageView>[0]['page']} url={url} />
  return <StandardPageView draft={draft} page={{ title: page.title ?? '', summary: page.summary, body: page.body }} url={url} />
}
