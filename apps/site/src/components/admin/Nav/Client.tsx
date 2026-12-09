'use client'

import { Link, NavGroup } from '@payloadcms/ui'
import { usePathname, useSearchParams } from 'next/navigation'
import React from 'react'

import { currentHref, isActivePath, startsOpen, type NavNode } from '@/lib/admin-nav'

function NavLinkItem({ node, pathname, search, current }: { node: Extract<NavNode, { type: 'link' }>; pathname: string; search: string; current: string | null }) {
  const active = node.href === current
  const label = (
    <>
      {active ? <div className="nav__link-indicator" /> : null}
      <span className="nav__link-label">{node.label}</span>
      {node.count ? (
        <span className={node.quiet ? 'wuwf-nav__count wuwf-nav__count--quiet' : 'wuwf-nav__count'}>
          <span aria-hidden="true">{node.count}</span>
          <span className="sr-only">{`, ${node.countLabel ?? node.count}`}</span>
        </span>
      ) : null}
    </>
  )
  // The page being shown is not a link to itself (Payload's own sidebar does the same).
  if (pathname === node.href || (node.href.includes('?') && node.href === current && isActivePath(pathname, node.href, search))) {
    return (
      <div className="nav__link" id={node.id}>
        {label}
      </div>
    )
  }
  return (
    <Link className="nav__link" href={node.href} id={node.id} prefetch={false}>
      {label}
    </Link>
  )
}

function NavNodes({
  nodes,
  pathname,
  search,
  current,
  openState,
  depth,
}: {
  nodes: NavNode[]
  pathname: string
  search: string
  current: string | null
  openState: Record<string, { open?: boolean }>
  depth: number
}) {
  return (
    <>
      {nodes.map((node) =>
        node.type === 'link' ? (
          <NavLinkItem current={current} key={node.id} node={node} pathname={pathname} search={search} />
        ) : depth === 0 ? (
          // A top-level group is a direct child of the sidebar's flex column, as in Payload's own: a wrapper here would shrink it to its text.
          <NavGroup key={node.label} label={node.label} isOpen={startsOpen(node, pathname, openState, search)}>
            <NavNodes current={current} depth={depth + 1} nodes={node.items} openState={openState} pathname={pathname} search={search} />
          </NavGroup>
        ) : (
          <div key={node.label} className="wuwf-nav__sub">
            <NavGroup label={node.label} isOpen={startsOpen(node, pathname, openState, search)}>
              <NavNodes current={current} depth={depth + 1} nodes={node.items} openState={openState} pathname={pathname} search={search} />
            </NavGroup>
          </div>
        ),
      )}
    </>
  )
}

export const AdminNavClient: React.FC<{ groups: Extract<NavNode, { type: 'group' }>[]; openState: Record<string, { open?: boolean }> }> = ({ groups, openState }) => {
  const pathname = usePathname()
  // A filtered list (Pages > Templates) is told apart from the whole list by its query.
  const search = useSearchParams()?.toString() ?? ''
  return <NavNodes current={currentHref(groups, pathname, search)} depth={0} nodes={groups} openState={openState} pathname={pathname} search={search} />
}
