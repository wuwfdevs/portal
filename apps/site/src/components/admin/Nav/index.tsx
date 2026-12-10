import { loadRecordPages } from '@/lib/page-templates/states-load'
import { templateCounts } from '@/lib/page-templates/states'
import { NavHamburger, NavWrapper } from '@payloadcms/next/client'
import { Logout } from '@payloadcms/ui'
import type { ServerProps } from 'payload'
import { PREFERENCE_KEYS } from 'payload/shared'
import React from 'react'

import { canSeeAudience, userCan } from '@/access/permissions'
import { PENDING_EVENTS_WHERE, pendingLine } from '@/lib/events/pending'
import { bannerState } from '@/lib/banner'
import { queueFilter } from '@/lib/network/queue'
import { Link } from '@payloadcms/ui'
import { TEMPLATE_SET_IDS, type TemplateSetId } from '@/lib/page-sets/registry'
import { RECORD_NOUN } from '@/lib/page-templates/arrangement'
import { RECORD_COLLECTION } from '@/lib/page-templates/preview'
import { RECORD_FIELD } from '@/lib/page-templates/record'
import { ADMIN_NAV, isNavGroup, pruneNav, type NavGroup as TreeGroup, type NavItem, type NavNode } from '@/lib/admin-nav'

import { AdminNavClient } from './Client'

/**
 * The admin sidebar: the tree in `lib/admin-nav.ts`, two levels deep, drawn with Payload's own pieces (its wrapper, hamburger, group
 * toggle and logout), so it opens, closes and remembers collapsed groups exactly as the stock sidebar does. Payload's `DefaultNav` is what
 * this replaces; it cannot nest. What a person sees is what they may read: a link is dropped when `permissions` say no, and a heading
 * with nothing left under it goes too.
 */

/** Who may open each custom view (`NavViewItem`): the same rule the view itself checks. A view missing here is shown to nobody. */
const VIEW_ACCESS: Record<string, (user: unknown) => boolean> = {
  analytics: (user) => canSeeAudience(user as Parameters<typeof canSeeAudience>[0]),
  analyticsSupport: (user) => canSeeAudience(user as Parameters<typeof canSeeAudience>[0]),
}

type Label = string | Record<string, string> | ((args: { t: (key: string) => string }) => string) | undefined

/** A name as Payload stores it: text, a per-language object, or a function of the translator. Falls back to the slug. */
function nameOf(label: Label, language: string, fallback: string): string {
  if (typeof label === 'string') return label
  if (typeof label === 'function') {
    try {
      return label({ t: (key: string) => key })
    } catch {
      return fallback
    }
  }
  if (label && typeof label === 'object') return label[language] ?? label.en ?? Object.values(label)[0] ?? fallback
  return fallback
}

/** Puts a count on the link with this id, wherever it sits in the tree. */
function withCount(nodes: NavNode[], id: string, count: number, countLabel: string): void {
  for (const n of nodes) {
    if (n.type === 'group') withCount(n.items, id, count, countLabel)
    else if (n.id === id) Object.assign(n, { count, countLabel })
  }
}

/**
 * Each template set's template and how many records it draws (its records, less those with a published page of their own), for Pages > Templates. Read as the person, so a count
 * they cannot read is left off; a failed read leaves the link to the set's list.
 */
async function loadTemplateLinks(payload: ServerProps['payload'], user: ServerProps['user']): Promise<Partial<Record<TemplateSetId, { id?: number | string; uses?: number }>>> {
  const out: Partial<Record<TemplateSetId, { id?: number | string; uses?: number }>> = {}
  await Promise.all(
    TEMPLATE_SET_IDS.map(async (set) => {
      try {
        // A show's count also leaves out the shows whose address draws a home page in another set (Unearthing Florida) or their own design (`lib/page-templates/states.ts`).
        if (set === 'show') {
          const { template, rows } = await loadRecordPages(payload, 'show')
          out[set] = { id: template?.id, uses: templateCounts(rows).drawn }
          return
        }
        const field = RECORD_FIELD[set]
        const [template, own, records] = await Promise.all([
          payload.find({ collection: 'pages', depth: 0, draft: true, limit: 1, overrideAccess: false, user, pagination: false, select: { title: true }, where: { and: [{ pageSet: { equals: set } }, { [field]: { exists: false } }] } }),
          payload.count({ collection: 'pages', overrideAccess: false, user, where: { and: [{ pageSet: { equals: set } }, { [field]: { exists: true } }, { _status: { equals: 'published' } }] } }),
          payload.count({ collection: RECORD_COLLECTION[set], overrideAccess: false, user }),
        ])
        out[set] = { id: template.docs[0]?.id, uses: Math.max(0, records.totalDocs - own.totalDocs) }
      } catch {
        out[set] = {}
      }
    }),
  )
  return out
}

export const AdminNav: React.FC<ServerProps> = async ({ payload, permissions, user, i18n, visibleEntities }) => {
  const { collections, globals } = payload.config
  const visible = (kind: 'collection' | 'global', slug: string) => {
    const list = kind === 'collection' ? visibleEntities?.collections : visibleEntities?.globals
    return list ? (list as readonly string[]).includes(slug) : true
  }
  const canRead = (kind: NavItem['kind'], slug: string) => {
    if (kind === 'view') return VIEW_ACCESS[slug]?.(user) ?? false
    // A filtered list or a template shows to whoever may read the collection.
    const ofCollection = kind === 'collection' || kind === 'list' || kind === 'template'
    const entry = ofCollection ? permissions?.collections?.[slug] : permissions?.globals?.[slug]
    return Boolean(entry?.read) && visible(ofCollection ? 'collection' : 'global', slug)
  }

  const nameFor = (item: NavItem): string => {
    if (item.label) return item.label
    if (item.kind === 'view' || item.kind === 'list' || item.kind === 'template') return item.label
    if (item.kind === 'collection') {
      const found = collections.find((c) => c.slug === item.slug)
      return nameOf(found?.labels?.plural as Label, i18n.language, item.slug)
    }
    const found = globals.find((x) => x.slug === item.slug)
    return nameOf(found?.label as Label, i18n.language, item.slug)
  }

  const adminRoute = payload.config.routes.admin
  const templates = await loadTemplateLinks(payload, user)
  const toNode = (entry: NavItem | TreeGroup): NavNode =>
    isNavGroup(entry)
      ? { type: 'group', label: entry.label, items: entry.items.map(toNode) }
      : entry.kind === 'view'
        ? { type: 'link', label: entry.label, href: `${adminRoute}${entry.path}`, id: `nav-view-${entry.slug}` }
        : entry.kind === 'template'
          ? {
            type: 'link',
            label: entry.label,
            href: templates[entry.set]?.id !== undefined ? `${adminRoute}/collections/pages/${templates[entry.set]!.id}` : `${adminRoute}/collections/pages?where[pageSet][equals]=${entry.set}`,
            id: `nav-template-${entry.set}`,
            ...(templates[entry.set]?.uses !== undefined ? { count: templates[entry.set]!.uses, countLabel: `drawn for ${templates[entry.set]!.uses} ${templates[entry.set]!.uses === 1 ? RECORD_NOUN[entry.set].one : RECORD_NOUN[entry.set].many}`, quiet: true } : {}),
          }
          : entry.kind === 'list'
          ? { type: 'link', label: entry.label, href: `${adminRoute}/collections/${entry.slug}?${entry.query}`, id: `nav-${entry.slug}-${entry.label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}` }
          : {
            type: 'link',
            label: nameFor(entry),
            href: `${adminRoute}/${entry.kind === 'collection' ? 'collections' : 'globals'}/${entry.slug}`,
            id: entry.kind === 'collection' ? `nav-${entry.slug}` : `nav-global-${entry.slug}`,
          }

  const groups = pruneNav(ADMIN_NAV, canRead).map((g) => toNode(g) as Extract<NavNode, { type: 'group' }>)

  // The calendar's review queue, for staff who review it (the review fields are readable with `content.write`). A failed count shows none.
  if (canRead('collection', 'events') && userCan(user as Parameters<typeof userCan>[0], 'content.write')) {
    const pending = await payload
      .count({ collection: 'events', overrideAccess: false, user, where: PENDING_EVENTS_WHERE as never })
      .then((r) => r.totalDocs)
      .catch(() => 0)
    if (pending > 0) withCount(groups, 'nav-events', pending, pendingLine(pending))
  }

  // The network queue's Waiting tab, for whoever may read it. A failed count shows none.
  if (canRead('collection', 'network-items')) {
    const waiting = await payload
      .count({ collection: 'network-items', overrideAccess: false, user, where: queueFilter({ view: 'waiting' }).where })
      .then((r) => r.totalDocs)
      .catch(() => 0)
    if (waiting > 0) withCount(groups, 'nav-network-items', waiting, `${waiting} ${waiting === 1 ? 'story is' : 'stories are'} waiting`)
  }

  // The site banner is an emergency control, so it is pinned above the tree with its state (it is also under Site settings). A failed read shows the link without a state.
  const banner = canRead('global', 'site-banner')
    ? await payload
        .findGlobal({ slug: 'site-banner', depth: 0, overrideAccess: false, user })
        .then((doc) => bannerState(doc as never))
        .catch(() => null)
    : undefined

  // Which groups the person has collapsed (Payload keeps this per person; the toggle writes it).
  const prefs = user?.collection
    ? await payload
        .find({
          collection: 'payload-preferences',
          depth: 0,
          limit: 1,
          pagination: false,
          where: {
            and: [{ key: { equals: PREFERENCE_KEYS.NAV } }, { 'user.relationTo': { equals: user.collection } }, { 'user.value': { equals: user.id } }],
          },
        })
        .then((res) => res.docs[0]?.value as { groups?: Record<string, { open?: boolean }> } | undefined)
        .catch(() => undefined)
    : undefined

  return (
    <NavWrapper baseClass="nav">
      <nav className="nav__wrap" aria-label="Admin">
        {banner !== undefined ? (
          <Link className={banner?.on ? 'wuwf-nav__banner wuwf-nav__banner--on' : 'wuwf-nav__banner'} href={`${adminRoute}/globals/site-banner`} id="nav-pinned-site-banner" prefetch={false}>
            <span>Site banner</span>
            <span className="wuwf-nav__banner-state">{banner?.text ?? 'Edit'}</span>
          </Link>
        ) : null}
        <AdminNavClient groups={groups} openState={prefs?.groups ?? {}} />
        <div className="nav__controls">
          <Logout />
        </div>
      </nav>
      <div className="nav__header">
        <div className="nav__header-content">
          <NavHamburger baseClass="nav" />
        </div>
      </div>
    </NavWrapper>
  )
}

export default AdminNav
