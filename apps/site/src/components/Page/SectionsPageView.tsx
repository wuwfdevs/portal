import React from 'react'

import { RenderSections } from '@/blocks/sections/RenderSections'
import type { SectionContext, SectionData } from '@/blocks/sections/types'
import { LivePreviewListener } from '@/components/LivePreviewListener'
import { PayloadRedirects } from '@/components/PayloadRedirects'
import { SectionNav } from '@/components/SectionNav'
import { HomeFoot } from '@/components/Page/HomeFoot'
import { FunderFoot } from '@/components/Page/FunderFoot'
import { SetFooter } from '@/components/Page/SetFooter'
import { loadSetNavPages } from '@/lib/page-sets/load'
import { setHomeHref, setNavItems } from '@/lib/page-sets/nav'
import { pageSetOf } from '@/lib/page-sets/registry'
import { resolveTheme } from '@/lib/page-themes/themes'
import { relationId } from '@/lib/section-data/shape'

export interface SectionsPageData {
  id?: number | string
  title?: string | null
  pageSet?: string | null
  /** The production the page speaks for (`pages.show`): where the set's funder foot reads its agreements. */
  show?: unknown
  theme?: string | null
  sections?: SectionData[] | null
  /** A section's or topic's template: the sections under its list ("Below the list", `pages.sectionsBelow`). */
  sectionsBelow?: SectionData[] | null
  /** A page that asks not to be listed (the thank-you page) shows no strip of its set's pages. */
  noindex?: boolean | null
}

/**
 * A page built from sections (`template: sections`). It reads the page record and the page set's navigation, never the request, so the page
 * stays cached (PAGE-BLOCKS.md → Rendering). The theme is the page's own choice, else its set's, else the station's. Its sub-navigation is
 * the set's published pages, through `components/SectionNav`. The home set also ends with `HomeFoot` (the way to every story, and the membership appeal).
 */
export async function SectionsPageView({
  page,
  draft,
  url,
  query,
  listeningHub,
  slots,
  record,
  head,
  list,
  foot,
}: {
  page: SectionsPageData
  draft: boolean
  url: string
  query?: SectionContext['query']
  listeningHub?: SectionContext['listeningHub']
  slots?: SectionContext['slots']
  /** The record a template set's page is drawn for (`lib/page-templates`), handed to the blocks; a show's also stands for the page's production. */
  record?: SectionContext['record']
  /** The record's fixed head, drawn before the sections (`components/Templates/RecordHead`): never an editor's to delete. */
  head?: React.ReactNode
  /** The record's list, drawn after the sections and before the sections below it (`components/Templates/RecordList`): the template's, not a section. */
  list?: React.ReactNode
  /** The record's fixed foot, drawn after them (a fellowship's explanation). */
  foot?: React.ReactNode
}) {
  const set = pageSetOf(page.pageSet)
  const theme = resolveTheme(page.theme, set?.theme)
  // A page that names a production speaks for it: blocks and the funder foot read the production by this id (`SectionContext.show`). The show template names none: it speaks for
  // the show at the address it is drawn at.
  const showId = record?.kind === 'show' ? record.show.show.id : relationId(page.show)
  const nav = set && set.subNav ? await loadSetNavPages(set.id, set.perShow ? showId : null)() : null
  const items = set && nav ? setNavItems(nav.pages, url, { showPath: nav.showPath }) : []
  const home = set && nav ? setHomeHref(nav.pages, { showPath: nav.showPath }) : null
  const context: SectionContext = { themeId: theme.id, setId: set?.id ?? null, draft, pageId: page.id, ...(showId !== null ? { show: { id: showId, path: record?.kind === 'show' ? record.show.show.path : null } } : {}), ...(query ? { query } : {}), ...(listeningHub ? { listeningHub } : {}), ...(slots ? { slots } : {}), ...(record ? { record } : {}) }
  return (
    <article data-page-theme={theme.id}>
      {/* Allows redirects for valid pages too */}
      <PayloadRedirects disableNotFound url={url} />
      {draft && <LivePreviewListener />}
      {set && set.subNav && !page.noindex && items.length > 0 && <SectionNav band={theme.nav} hideTitle={!set.navTitle} homeHref={home ?? undefined} label={set.name} items={items} />}
      {head}
      <RenderSections sections={page.sections} context={context} />
      {list}
      {page.sectionsBelow && page.sectionsBelow.length > 0 && <RenderSections sections={page.sectionsBelow} context={context} />}
      {foot}
      {set && <SetFooter items={items} set={set} />}
      {set?.funderFoot && <FunderFoot productionId={showId} />}
      {set?.id === 'home' && <HomeFoot />}
    </article>
  )
}
