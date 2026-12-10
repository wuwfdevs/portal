'use client'

import { useConfig, useDocumentInfo } from '@payloadcms/ui'
import React, { useEffect, useState } from 'react'

import type { NprChecklistResponse } from '@/collections/Posts/nprChecklistEndpoint'
import type { NprCheck } from '@/lib/network/outbound/eligibility'

/**
 * The checklist beside "Share with public radio" (`CDS-DISTRIBUTION.md`, section 4): whether the story would be shared once published, which of
 * NPR's conditions for Local Headlines and the app's listening mix it meets, what travels as a link back, and what the station last did with
 * it. It reads the story as last saved (`GET /api/posts/npr-checklist`) and reads it again a moment after each save. None of it blocks a save.
 */

const MODE: Readonly<Record<NprChecklistResponse['mode'], string>> = {
  off: 'Sharing is switched off for the station, so nothing is sent yet.',
  dryRun: 'The station is in a trial run: the story is checked and recorded, not sent.',
  send: 'The station is sharing stories.',
}

const STATUS: Readonly<Record<string, string>> = {
  sent: 'Shared',
  removed: 'Taken down',
  failed: 'Not sent',
  pending: 'Waiting to send',
  'not-eligible': 'Not shared',
  'dry-run': 'Checked in a trial run',
}

const REFETCH_AFTER_MS = 1500

function Checks({ checks }: { checks: NprCheck[] }) {
  return (
    <ul>
      {checks.map((c) => (
        <li key={c.key} className={c.ok ? 'wuwf-npr-check wuwf-npr-check--ok' : 'wuwf-npr-check wuwf-npr-check--missing'}>
          <span aria-hidden="true">{c.ok ? '✓' : '✗'}</span> <span className="sr-only">{c.ok ? 'Met: ' : 'Missing: '}</span>
          {c.label}
        </li>
      ))}
    </ul>
  )
}

export function NprChecklist() {
  const { id, savedDocumentData, hasPublishedDoc } = useDocumentInfo()
  const { config } = useConfig()
  const api = `${config.serverURL ?? ''}${config.routes.api}`
  const savedAt = typeof savedDocumentData?.updatedAt === 'string' ? savedDocumentData.updatedAt : ''
  const [data, setData] = useState<NprChecklistResponse | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (id === undefined || id === null) return
    let live = true
    const timer = setTimeout(
      async () => {
        try {
          const res = await fetch(`${api}/posts/npr-checklist?id=${encodeURIComponent(String(id))}`, { credentials: 'include', cache: 'no-store' })
          const body = (await res.json()) as NprChecklistResponse & { error?: string }
          if (!live) return
          if (!res.ok) throw new Error(body.error ?? 'The checklist could not be read.')
          setData(body)
          setError(null)
        } catch (e) {
          if (live) setError(e instanceof Error ? e.message : 'The checklist could not be read.')
        }
      },
      data ? REFETCH_AFTER_MS : 0,
    )
    return () => {
      live = false
      clearTimeout(timer)
    }
    // `data` only decides the first wait; a new save is what asks again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, id, savedAt])

  if (id === undefined || id === null) return <div className="wuwf-template-panel wuwf-npr-checklist"><p>Save the story to see what NPR will do with it.</p></div>
  if (error && !data) return <div className="wuwf-template-panel wuwf-npr-checklist"><p className="wuwf-template-panel__error">{error}</p></div>
  if (!data) return <div className="wuwf-template-panel wuwf-npr-checklist"><p>Reading…</p></div>
  const { checklist, delivery, mode } = data
  if (!checklist) return null

  return (
    <div className="wuwf-template-panel wuwf-npr-checklist" aria-live="polite">
      <div>
        <h3>NPR network</h3>
        <p>{MODE[mode]}</p>
        {checklist.notShared ? <p>Not shared: {checklist.notShared}</p> : <p>{hasPublishedDoc ? 'Goes to NPR\'s network, as published.' : 'Goes to NPR\'s network once published.'}</p>}
        {delivery ? (
          <p>
            Last: {STATUS[delivery.status] ?? delivery.status}
            {delivery.lastSentAt ? `, ${new Date(delivery.lastSentAt).toLocaleString()}` : ''}
            {delivery.message ? `. ${delivery.message}` : ''}
          </p>
        ) : null}
      </div>
      {!checklist.notShared && checklist.offered ? (
        <div>
          <h3>Local headlines on NPR</h3>
          <Checks checks={checklist.headlines} />
          <p className="wuwf-template-rows__note">{checklist.wordCount} words. NPR lists a story for 72 hours after it is published; none of this stops it being shared.</p>
        </div>
      ) : null}
      {!checklist.notShared && checklist.offered && checklist.listening ? (
        <div>
          <h3>The NPR app&apos;s listening mix</h3>
          <Checks checks={checklist.listening} />
        </div>
      ) : null}
      {!checklist.notShared && (checklist.linkedBack.length || checklist.leftOut.length) ? (
        <div>
          <h3>What other stations get</h3>
          {checklist.linkedBack.length ? <p>Sent as a link back to wuwf.org: {checklist.linkedBack.join(', ')}.</p> : null}
          {checklist.leftOut.length ? <p>Left out: {checklist.leftOut.join(', ')}.</p> : null}
        </div>
      ) : null}
      {error ? <p className="wuwf-template-panel__error">{error}</p> : null}
    </div>
  )
}
