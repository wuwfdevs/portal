import React from 'react'

import { fmtNumber, niceScale, type Attention, type Chart } from '@/lib/analytics-screen/report'

/**
 * Pieces the Analytics screens share. Server components, drawn with Payload's theme variables only (`analytics.scss`): each series names a
 * CSS variable (`--wuwf-series-<name>`), never a colour. Every picture has its figures in a table beside it for a screen reader.
 */

export const seriesVar = (value: string) => `var(--wuwf-series-${value.replace(/[^a-z_]/g, '')})`

/** A panel: a heading, and its body or a sentence saying why there is none. */
export function Panel({ title, id, children, actions, className }: { title: string; id: string; children: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={`wuwf-analytics__panel${className ? ` ${className}` : ''}`}>
      <div className="wuwf-analytics__panel-head">
        <h2 id={id}>{title}</h2>
        {actions}
      </div>
      {children}
    </section>
  )
}

/** Links that switch a view (By source / By format, All / Read / …): the current one is marked, not a link. */
export function Segmented({ label, items }: { label: string; items: { key: string; label: string; href: string; current: boolean }[] }) {
  return (
    <nav aria-label={label} className="wuwf-analytics__segmented">
      {items.map((i) =>
        i.current ? (
          <span aria-current="true" key={i.key}>
            {i.label}
          </span>
        ) : (
          <a href={i.href} key={i.key}>
            {i.label}
          </a>
        ),
      )}
    </nav>
  )
}

/** Reading, listening and watching as one bar, with a key. */
export function AttentionBar({ attention, compact = false }: { attention: Attention; compact?: boolean }) {
  const total = attention.seconds
  const parts = [
    { key: 'read', label: 'Reading', seconds: attention.readSeconds },
    { key: 'listen', label: 'Listening', seconds: attention.listenSeconds },
    { key: 'watch', label: 'Watching', seconds: attention.watchSeconds },
  ]
  return (
    <>
      <div aria-hidden="true" className={`wuwf-analytics__split${compact ? ' is-compact' : ''}`}>
        {total > 0 && parts.map((p) => (p.seconds > 0 ? <span key={p.key} style={{ width: `${(p.seconds / total) * 100}%`, background: seriesVar(p.key) }} /> : null))}
      </div>
      {!compact && (
        <ul className="wuwf-analytics__key">
          {parts.map((p) => (
            <li key={p.key}>
              <i aria-hidden="true" style={{ background: seriesVar(p.key) }} />
              {p.label} <strong>{fmtNumber(p.seconds / 60)}</strong>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

const GRAIN_WORD: Record<Chart['grain'], string> = { hour: 'Hour', day: 'Day', week: 'Week of', month: 'Month' }

/** A stacked bar chart of minutes per bucket, with gridlines, a key and the figures as a table under "Show the figures". */
export function StackedChart({ chart, empty, unit = 'minutes' }: { chart: Chart; empty: string; unit?: string }) {
  const { top, ticks } = niceScale(chart.max)
  if (!(chart.max > 0)) return <p className="wuwf-analytics__muted">{empty}</p>
  const every = Math.max(1, Math.ceil(chart.buckets.length / (chart.grain === 'hour' ? 8 : 9)))
  return (
    <>
      <div aria-hidden="true" className="wuwf-analytics__chart">
        <div className="wuwf-analytics__chart-grid">
          {ticks
            .slice()
            .reverse()
            .map((t) => (
              <div key={t}>
                <span>{fmtNumber(t)}</span>
              </div>
            ))}
        </div>
        <div className="wuwf-analytics__chart-bars">
          {chart.buckets.map((b, i) => (
            <div className="wuwf-analytics__chart-col" key={b.key} title={`${b.label}: ${fmtNumber(b.total)} ${unit}`}>
              <div className="wuwf-analytics__chart-stack" style={{ height: `${(b.total / top) * 100}%` }}>
                {b.values.map((v, j) =>
                  v > 0 ? <span key={chart.series[j]!.value} style={{ flexGrow: v, background: seriesVar(chart.series[j]!.value) }} /> : null,
                )}
              </div>
              <span className="wuwf-analytics__chart-label">{i % every === 0 ? b.label : ''}</span>
            </div>
          ))}
        </div>
      </div>
      <ul className="wuwf-analytics__key">
        {chart.series.map((s) => (
          <li key={s.value}>
            <i aria-hidden="true" style={{ background: seriesVar(s.value) }} />
            {s.label}
          </li>
        ))}
      </ul>
      <details className="wuwf-analytics__figures">
        <summary>Show the figures</summary>
        <table className="wuwf-analytics__table">
          <thead>
            <tr>
              <th scope="col">{GRAIN_WORD[chart.grain]}</th>
              {chart.series.map((s) => (
                <th key={s.value} scope="col">
                  {s.label}
                </th>
              ))}
              <th scope="col">Total {unit}</th>
            </tr>
          </thead>
          <tbody>
            {chart.buckets.map((b) => (
              <tr key={b.key}>
                <th scope="row">{b.label}</th>
                {b.values.map((v, j) => (
                  <td key={chart.series[j]!.value}>{fmtNumber(v)}</td>
                ))}
                <td>{fmtNumber(b.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  )
}

/** A breakdown: label, a bar for its share, the share. */
export function ShareList({ rows, empty }: { rows: { value: string; label: string; share: number }[]; empty: string | null }) {
  if (!rows.length) return <p className="wuwf-analytics__muted">{empty ?? 'Nothing in this range.'}</p>
  return (
    <dl className="wuwf-analytics__shares">
      {rows.map((r) => (
        <div key={r.value}>
          <dt>{r.label}</dt>
          <dd>
            <span aria-hidden="true" className="wuwf-analytics__share-bar">
              <span style={{ width: `${Math.round(r.share * 100)}%` }} />
            </span>
            <strong>{Math.round(r.share * 100)}%</strong>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** A notice above the figures (setup, a failed part, Chartbeat days). */
export function Notice({ tone = 'info', children }: { tone?: 'info' | 'error'; children: React.ReactNode }) {
  return (
    <p className={`wuwf-analytics__notice${tone === 'error' ? ' is-error' : ''}`} role={tone === 'error' ? 'status' : undefined}>
      {children}
    </p>
  )
}
