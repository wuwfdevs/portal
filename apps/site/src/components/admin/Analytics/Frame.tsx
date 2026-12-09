import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter, SetStepNav } from '@payloadcms/ui'
import { redirect } from 'next/navigation'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { canSeeAudience } from '@/access/permissions'

import './analytics.scss'

/**
 * The Analytics screens' frame: Payload's own template (a custom view is rendered bare), the access rule (`canSeeAudience`, the same rule
 * the sidebar uses in `components/admin/Nav`, `VIEW_ACCESS`) and the heading. A person without access sees one sentence and no figures.
 */
export async function AnalyticsFrame({
  props,
  title,
  intro,
  children,
}: {
  props: AdminViewServerProps
  title: string
  intro: string
  children: () => Promise<React.ReactNode>
}) {
  const { initPageResult, searchParams, params, i18n, payload } = props
  const viewer = initPageResult.req.user
  if (!viewer) redirect(`${payload.config.routes.admin}/login`)
  // A custom view gets the person's permissions only inside `initPageResult`; without them the sidebar hides everything. The entity lists are
  // copied, as Payload does, because React 19 refuses the read-only originals.
  const { permissions, locale, visibleEntities } = initPageResult
  const template = {
    i18n,
    locale,
    params,
    payload,
    permissions,
    req: initPageResult.req,
    searchParams,
    user: viewer,
    visibleEntities: { collections: [...(visibleEntities?.collections ?? [])], globals: [...(visibleEntities?.globals ?? [])] },
  }
  const allowed = canSeeAudience(viewer as Parameters<typeof canSeeAudience>[0])
  return (
    <DefaultTemplate {...template}>
      {/* A custom view sets no breadcrumb of its own; this one is the sidebar's place: Analytics / Content. */}
      <SetStepNav nav={[{ label: 'Analytics' }, { label: title }]} />
      <Gutter className="wuwf-analytics">
        <header className="wuwf-analytics__head">
          <h1>{title}</h1>
          <p className="wuwf-analytics__muted">{intro}</p>
        </header>
        {allowed ? await children() : <p>Your account does not have access to this screen.</p>}
      </Gutter>
    </DefaultTemplate>
  )
}
