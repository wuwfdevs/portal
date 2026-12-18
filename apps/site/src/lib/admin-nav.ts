import type { TemplateSetId } from '@/lib/page-sets/registry'
import { TEMPLATE_LABEL } from '@/lib/page-templates/arrangement'

/**
 * The admin sidebar, as data. One tree decides what staff see, in what order, and under which heading; nothing else does.
 *
 * Payload's own sidebar is one level deep and orders groups by where a collection first appears in the config, so it cannot say "Events >
 * RadioLive > Shows". `components/admin/Nav` draws this tree instead, and `plugins/adminNav.ts` sets every entity's `admin.group` to its
 * top-level heading here, so the dashboard's cards agree with the sidebar. Nothing in a collection's own config names a group.
 *
 * Pure TypeScript: it is imported by the config, so it must not import Payload, React or the app. `admin-nav.test.ts` and
 * `tests/int/admin-navigation.int.spec.ts` fail when a collection or global is in no place here, so a new one cannot quietly go missing.
 *
 * The order of the tree is the order of the sidebar, and `plugins/adminNav.ts` sorts the config the same way, so the dashboard's cards follow it too.
 *
 * Adding a screen: put its slug in the group an editor would look in, in order of how often it is opened (most used first). Moving a page into `pages` (PAGE-BLOCKS.md phases 4 to 7) means
 * deleting its line from "Pages". A group with more than about six items is a reason to give it sub-groups.
 */

export type NavEntityKind = 'collection' | 'global'

/** One link: a collection's list, or a global's edit screen. `label` replaces the entity's own name where the heading above already gives context. */
export type NavEntityItem = { kind: NavEntityKind; slug: string; label?: string }

/**
 * A link to one of the site's own admin screens that is not a collection or a global (a custom view registered in `payload.config.ts`
 * under `admin.components.views`, at `path` under the admin). It is on no dashboard card, and who may open it is the view's own rule
 * (`components/admin/Nav`, `VIEW_ACCESS`).
 */
export type NavViewItem = { kind: 'view'; slug: string; label: string; path: `/${string}` }

/**
 * A collection's list narrowed by a query (Pages > Templates > Section pages: the pages in one set). It is no entity of its own (the collection is already in the tree), so it has
 * no dashboard card; it shows to whoever may read the collection, and it is the current link only on that list with that query (`currentHref`).
 */
export type NavListItem = { kind: 'list'; slug: string; label: string; query: string }

/**
 * A template set's template (Pages > Templates > Section, board 29f): the page in the set that names no record. The sidebar links straight to it, with how many records it draws
 * (`components/admin/Nav` looks both up); with no template yet it is the set's list of pages. Like a filtered list it is no entity of its own.
 */
export type NavTemplateItem = { kind: 'template'; slug: 'pages'; set: TemplateSetId; label: string }

export type NavItem = NavEntityItem | NavViewItem | NavListItem | NavTemplateItem

/** A heading. Its items are links or further headings; the sidebar draws at most two levels (a group and a sub-group). */
export type NavGroup = { label: string; items: (NavItem | NavGroup)[] }

export const isNavGroup = (entry: NavItem | NavGroup): entry is NavGroup => 'items' in entry

const c = (slug: string, label?: string): NavItem => ({ kind: 'collection', slug, ...(label ? { label } : {}) })
const g = (slug: string, label?: string): NavItem => ({ kind: 'global', slug, ...(label ? { label } : {}) })
const v = (slug: string, label: string, path: `/${string}`): NavItem => ({ kind: 'view', slug, label, path })
/** A set's template, by the set's name in the admin ("Section"). */
const tpl = (set: TemplateSetId): NavItem => ({ kind: 'template', slug: 'pages', set, label: TEMPLATE_LABEL[set] })

export const ADMIN_NAV: readonly NavGroup[] = [
  // Headings and the links inside them are in the order staff reach for them, most used first (owner, 2026-12-10). Each person sees the tree
  // pruned to what they may read, so the order only has to suit the newsroom: Member Services finds Audience near its top anyway.
  {
    // Editors' daily screens only: the NPR network's set-up and log screens are under System.
    label: 'Stories',
    items: [c('posts'), c('network-items'), c('clips')],
  },
  {
    // Pictures are opened nearly as often as stories (alt text, credits, galleries). Charts are things put in a story too.
    label: 'Media library',
    items: [c('media'), c('audio'), c('video'), { label: 'Charts & data', items: [c('visualizations'), c('datasets'), c('dataset-versions', 'Uploads')] }],
  },
  {
    label: 'Events',
    items: [
      { label: 'Community calendar', items: [c('events'), c('event-categories', 'Categories')] },
      { label: 'RadioLive', items: [c('performances'), c('artists')] },
      { label: 'Sports', items: [c('games'), c('game-updates'), c('teams'), c('standings')] },
    ],
  },
  {
    // Templates (owner, 2026-12-08; board 29f): each set's template, with how many records it draws. A record's own page is reached from its template ("Own pages") or All pages.
    // Forms are built with pages (the Form block), so they sit here with their responses.
    label: 'Pages',
    items: [
      c('pages', 'All pages'),
      c('forms'),
      c('form-submissions', 'Form responses'),
      { label: 'Templates', items: [tpl('section'), tpl('topic'), tpl('person'), tpl('show'), tpl('fellowship')] },
    ],
  },
  {
    // Shows and what belongs only to shows. Series and fellowships file stories (and carry agreements), so they are under Organize.
    label: 'Shows',
    items: [c('productions'), c('sites'), c('seasons'), c('archive-items', 'Archive')],
  },
  {
    // The Chartbeat replacement (owner, 2026-12-02): how stories, episodes and clips did, and what leads to support. Custom views only, so it
    // has no dashboard card (`ANALYTICS.md`, "The Analytics screens"). Who may open them is `VIEW_ACCESS` in `components/admin/Nav`.
    label: 'Analytics',
    items: [v('analytics', 'Content', '/analytics'), v('analyticsSupport', 'Support', '/analytics/support')],
  },
  {
    // Placements change monthly; sponsors and agreements far less often.
    label: 'Sponsorship',
    items: [c('placement-items'), c('sponsors'), c('underwriting-agreements', 'Agreements'), g('sponsorship-settings', 'Settings')],
  },
  {
    // "Audience" (owner, 2026-11-26; was "Members & accounts"): readers' accounts and memberships. Its Analytics screen moved to Analytics >
    // Content on 2026-12-02. Staff accounts are the CMS's own users, so they sit under System (owner, 2026-11-26).
    label: 'Audience',
    items: [c('memberships'), c('audience-profiles'), c('sports-signups'), c('member-feeds'), g('giving-settings')],
  },
  {
    // How stories are filed and credited. Topics are made most often.
    label: 'Organize',
    items: [c('categories'), c('sections'), c('contributors'), c('series'), c('fellowships'), c('publishing-identities')],
  },
  {
    label: 'System',
    items: [c('redirects'), c('users'), c('search'), { label: 'NPR network', items: [c('network-sources', 'Sources'), c('cds-deliveries', 'Delivery log')] }],
  },
  {
    // Last, and the only heading made of globals alone: Payload's dashboard lists every collection's group before any global-only group,
    // so this is where the dashboard puts it too. `admin-nav.test.ts` holds the order. The site banner is also pinned above the tree with its state
    // (`components/admin/Nav`), because it is an emergency control.
    label: 'Site settings',
    items: [g('site-banner'), g('listen-live'), g('shared-text'), g('header'), g('footer'), g('site-settings')],
  },
]

/**
 * Entities that are deliberately in no group: no sidebar link and no dashboard card. Each says why; the test requires every one of
 * them to be hidden (`admin.hidden`) or `admin.group: false` in its own config, so this list and the configs cannot drift.
 */
export const NAV_OMITTED: readonly { kind: NavEntityKind; slug: string; why: string }[] = [
  { kind: 'collection', slug: 'live-updates', why: 'Posted from inside their live blog; reachable by address only.' },
  { kind: 'collection', slug: 'submission-rate-limits', why: 'Internal bookkeeping for the event form.' },
  { kind: 'collection', slug: 'event-submission-images', why: 'Pictures belong to a submitted event and are reached from it.' },
  { kind: 'collection', slug: 'portal-sign-ins', why: 'Records of one-time Portal tokens; never edited.' },
]

/** Every link in the tree, in order, with the top-level heading it sits under. */
export function navEntries(tree: readonly NavGroup[] = ADMIN_NAV): { kind: NavEntityKind; slug: string; group: string; path: string[] }[] {
  const out: { kind: NavEntityKind; slug: string; group: string; path: string[] }[] = []
  const walk = (group: NavGroup, top: string, path: string[]) => {
    for (const entry of group.items) {
      if (isNavGroup(entry)) walk(entry, top, [...path, entry.label])
      // A custom view or a filtered list is no entity: it has no `admin.group` to set and no dashboard card.
      else if (entry.kind !== 'view' && entry.kind !== 'list' && entry.kind !== 'template') out.push({ kind: entry.kind, slug: entry.slug, group: top, path })
    }
  }
  for (const group of tree) walk(group, group.label, [group.label])
  return out
}

/** The top-level heading an entity sits under, or null when it is not in the tree. This is what its `admin.group` is set to. */
export function topGroupOf(kind: NavEntityKind, slug: string, tree: readonly NavGroup[] = ADMIN_NAV): string | null {
  return navEntries(tree).find((e) => e.kind === kind && e.slug === slug)?.group ?? null
}

/**
 * The tree as one signed-in person may see it: links they cannot read are dropped, and a heading left with nothing under it goes too
 * (an editor never sees an empty "Audience"). `canRead` is how the caller answers "may this person open this?".
 */
export function pruneNav(tree: readonly NavGroup[], canRead: (kind: NavItem['kind'], slug: string) => boolean): NavGroup[] {
  const prune = (group: NavGroup): NavGroup | null => {
    const items: (NavItem | NavGroup)[] = []
    for (const entry of group.items) {
      if (isNavGroup(entry)) {
        const kept = prune(entry)
        if (kept) items.push(kept)
      } else if (canRead(entry.kind, entry.slug)) items.push(entry)
    }
    return items.length > 0 ? { label: group.label, items } : null
  }
  return tree.map(prune).filter((x): x is NavGroup => x !== null)
}

/** A resolved sidebar node, as the server hands it to the client: a link with its address, or a heading holding more nodes. */
/** A link may carry a count of things waiting for the person (the calendar's review queue), drawn beside its label with `countLabel` read aloud. */
/** `quiet` draws the count as plain figures: a template's records are not something waiting on the person. */
export type NavNode = { type: 'link'; label: string; href: string; id: string; count?: number; countLabel?: string; quiet?: boolean } | { type: 'group'; label: string; items: NavNode[] }

/**
 * Whether `pathname` is this address or somewhere under it (`/admin/collections/posts` and `/admin/collections/posts/12`, not `/admin/collections/posts-extra`). A link with a query
 * (a filtered list) is that list only, with every one of its query's values in `search` (Payload adds its own, such as the page number).
 */
export function isActivePath(pathname: string, href: string, search = ''): boolean {
  const q = href.indexOf('?')
  if (q === -1) return pathname.startsWith(href) && ['/', undefined].includes(pathname[href.length])
  if (pathname !== href.slice(0, q)) return false
  const want = new URLSearchParams(href.slice(q + 1))
  const have = new URLSearchParams(search)
  return [...want.entries()].every(([k, v]) => have.get(k) === v)
}

/**
 * The one link the page being shown belongs to: the longest href that `isActivePath` accepts, so Analytics > Support
 * (`/admin/analytics/support`) is not also shown as Content (`/admin/analytics`). Null when the page is in no link.
 */
export function currentHref(nodes: readonly NavNode[], pathname: string, search = ''): string | null {
  let best: string | null = null
  const walk = (list: readonly NavNode[]) => {
    for (const n of list) {
      if (n.type === 'group') walk(n.items)
      else if (isActivePath(pathname, n.href, search) && (best === null || n.href.length > best.length)) best = n.href
    }
  }
  walk(nodes)
  return best
}

/** Whether the page being shown is somewhere under this node, at any depth. */
export const holdsCurrentPage = (node: NavNode, pathname: string, search = ''): boolean =>
  node.type === 'link' ? isActivePath(pathname, node.href, search) : node.items.some((item) => holdsCurrentPage(item, pathname, search))

/**
 * Whether a heading starts open. Headings start closed: a sidebar of ten open lists is clutter. A heading the person opened or closed keeps
 * that choice (Payload stores it per person, by heading name); otherwise it is open only when the page they are on is inside it, so the
 * sidebar always shows where they are.
 */
export const startsOpen = (node: Extract<NavNode, { type: 'group' }>, pathname: string, saved: Record<string, { open?: boolean }>, search = ''): boolean =>
  saved[node.label]?.open ?? holdsCurrentPage(node, pathname, search)
