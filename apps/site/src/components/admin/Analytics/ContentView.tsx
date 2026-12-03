import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { compareLabel, rangeLabel } from '@/lib/analytics-screen/range'
import {
  FORMAT_FILTER_LABEL,
  FORMAT_FILTERS,
  fmtDuration,
  fmtNumber,
  minutes,
  NOTE,
  shownCount,
  TAB_LABEL,
  TABS,
  type Tab,
  type TableRow,
} from '@/lib/analytics-screen/report'
import { hrefWith, screenParamsOf } from '@/lib/analytics-screen/url'

import { AnalyticsFrame } from './Frame'
import { AttentionBar, Notice, Panel, Segmented, ShareList, StackedChart } from './parts'
import { Toolbar } from './Toolbar'

/**
 * Analytics > Content (`/admin/analytics`): how stories, episodes, shows and clips did, by reading, listening and watching together, for a
 * range of days ("Analytics › Content" board). It replaces Chartbeat for the newsroom. Figures come from the daily tables and, for today,
 * from PostHog (`lib/analytics-screen/load.ts`); this file only draws them. Totals only, never a person.
 */

const FAILED: Record<string, string> = {
  today: "today's figures (PostHog did not answer)",
  hourly: 'the chart by hour',
  uniques: 'uniques over the range (the sum of daily uniques is shown)',
  names: 'titles, sections and authors',
}

/** The first column's heading on each tab. */
const COLUMN_HEADING: Record<Tab, string> = { stories: 'Content', sections: 'Section', authors: 'Author', topics: 'Topic', referrers: 'Site' }

export async function ContentView(props: AdminViewServerProps) {
  return (
    <AnalyticsFrame intro="How stories, episodes and clips performed, by reading, listening and watching." props={props} title="Content">
      {async () => {
        const params = screenParamsOf(props.searchParams as Record<string, unknown>)
        const { loadContentScreen, TABLE_ROWS } = await import('@/lib/analytics-screen/load')
        const screen = await loadContentScreen(params).catch(() => null)
        if (!screen) return <Notice tone="error">The figures could not be loaded. Try again in a few minutes.</Notice>
        const base = `${props.payload.config.routes.admin}/analytics`
        const { choices } = screen
        const { range } = choices
        const filtered = choices.filter.section !== null || choices.filter.author !== null
        return (
          <>
            <Toolbar
              authors={screen.authors}
              base={base}
              compareLabel={compareLabel(range)}
              earliest={screen.earliest}
              environment={choices.environment}
              exportHref={hrefWith('/api/analytics/export', params, {})}
              label={rangeLabel(range)}
              params={params}
              posthogUrl={screen.posthogUrl}
              sections={screen.sections}
              today={screen.today}
            />

            {choices.environment === 'preview' && <Notice>Showing staging’s figures, not the public site’s.</Notice>}
            {!screen.hasData && (
              <Notice>
                {screen.rollupOn
                  ? 'No figures for this range yet. Each day is added the night after; earlier days come from the backfill or the Chartbeat import.'
                  : 'No figures for this range. The nightly rollup is not switched on here (ANALYTICS_ROLLUP), so only today can be shown.'}
              </Notice>
            )}
            {screen.failed.length > 0 && <Notice tone="error">Not available right now: {screen.failed.map((f) => FAILED[f] ?? f).join('; ')}. The rest is shown.</Notice>}
            {screen.hasChartbeat && (
              <Notice>
                Some days in this range are Chartbeat’s history: they have page views, uniques and reading time only, and their uniques are added up.
                {filtered && ' The source, device, region and frequency of these stories’ visits, their flags and their recirculation count PostHog’s days only.'}
              </Notice>
            )}

            <section aria-labelledby="attention-title" className="wuwf-analytics__panel">
              <h2 className="wuwf-analytics__eyebrow" id="attention-title">
                Attention minutes
              </h2>
              <p className="wuwf-analytics__big">
                <strong>{fmtNumber(minutes(screen.attention.seconds))}</strong> <span className="wuwf-analytics__muted">reading, listening and watching combined</span>
              </p>
              <AttentionBar attention={screen.attention} />
            </section>

            <ul aria-label="Headline figures" className="wuwf-analytics__tiles">
              {screen.tiles.map((t) => (
                <li className="wuwf-analytics__tile" key={t.key}>
                  <span className="wuwf-analytics__eyebrow">{t.label}</span>
                  <strong>{t.value}</strong>
                  {t.change ? (
                    <span className={`wuwf-analytics__change is-${t.change.direction}`}>
                      <span aria-hidden="true">{t.change.direction === 'up' ? '▲' : t.change.direction === 'down' ? '▼' : '='}</span>
                      <span className="sr-only">{t.change.direction === 'up' ? 'Up' : t.change.direction === 'down' ? 'Down' : 'Unchanged'} </span>
                      {t.change.text} <span className="wuwf-analytics__muted">{compareLabel(range)}</span>
                    </span>
                  ) : (
                    range.against && <span className="wuwf-analytics__muted wuwf-analytics__small">No comparison</span>
                  )}
                  {t.note && <span className="wuwf-analytics__muted wuwf-analytics__small">{t.note}</span>}
                </li>
              ))}
            </ul>

            <Panel
              actions={
                <Segmented
                  items={(['source', 'format'] as const).map((by) => ({ key: by, label: by === 'source' ? 'By source' : 'By format', href: hrefWith(base, params, { by: by === 'source' ? null : by }), current: choices.by === by }))}
                  label="Chart by"
                />
              }
              id="chart-title"
              title={`Engaged minutes by ${range.grain}`}
            >
              <StackedChart chart={screen.chart} empty="No engaged minutes in this range." />
            </Panel>

            <div className="wuwf-analytics__groups">
              {screen.breakdowns.map((b) => (
                <Panel id={`breakdown-${b.key}`} key={b.key} title={b.title}>
                  <ShareList empty={b.empty} rows={b.rows} />
                </Panel>
              ))}
            </div>

            <section aria-label="Content table" className="wuwf-analytics__panel wuwf-analytics__table-panel">
              <div className="wuwf-analytics__table-head">
                <nav aria-label="Table" className="wuwf-analytics__tabs">
                  {TABS.map((t) =>
                    t === choices.tab ? (
                      <span aria-current="page" key={t}>
                        {TAB_LABEL[t]}
                      </span>
                    ) : (
                      <a href={hrefWith(base, params, { tab: t === 'stories' ? null : t })} key={t}>
                        {TAB_LABEL[t]}
                      </a>
                    ),
                  )}
                </nav>
                {choices.tab !== 'referrers' && (
                  <Segmented
                    items={FORMAT_FILTERS.map((f) => ({ key: f, label: FORMAT_FILTER_LABEL[f], href: hrefWith(base, params, { format: f === 'all' ? null : f }), current: choices.format === f }))}
                    label="Format"
                  />
                )}
              </div>
              <ContentTable heading={COLUMN_HEADING[choices.tab]} referrers={choices.tab === 'referrers'} rows={screen.table.slice(0, TABLE_ROWS)} />
              {screen.table.length > TABLE_ROWS && (
                <p className="wuwf-analytics__muted wuwf-analytics__small">
                  The first {TABLE_ROWS} of {fmtNumber(screen.table.length)}. Export CSV has them all.
                </p>
              )}
              {choices.tab === 'referrers' && filtered && (
                <p className="wuwf-analytics__muted wuwf-analytics__small">These stories’ views from each site, not visits: a visit that read two of them counts twice.</p>
              )}
            </section>

            <p className="wuwf-analytics__muted wuwf-analytics__small wuwf-analytics__foot">{NOTE}</p>
          </>
        )
      }}
    </AnalyticsFrame>
  )
}

function ContentTable({ rows, referrers: referrersTab, heading }: { rows: TableRow[]; referrers: boolean; heading: string }) {
  if (!rows.length) return <p className="wuwf-analytics__muted">Nothing in this range.</p>
  // The site's referring sites count visits; one section's or author's count its stories' quality views like any other row.
  const referrers = referrersTab && rows.some((r) => r.visits !== undefined)
  return (
    <table className="wuwf-analytics__table wuwf-analytics__content-table">
      <thead>
        <tr>
          <th scope="col">{heading}</th>
          <th aria-sort="descending" scope="col">
            Attention min
          </th>
          <th scope="col">Views</th>
          <th scope="col">{referrers ? 'Visits' : 'Quality'}</th>
          <th scope="col">Uniques</th>
          <th scope="col">Avg. engaged</th>
          {!referrersTab && <th scope="col">Completion</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row">
              <span className="wuwf-analytics__title">
                {r.adminHref ? <a href={r.adminHref}>{r.title}</a> : r.title}
                {r.href && (
                  <a aria-label={`${r.title} on the site`} className="wuwf-analytics__muted wuwf-analytics__small" href={r.href} rel="noopener" target="_blank">
                    {' '}
                    View
                  </a>
                )}
              </span>
              {(r.chip || r.meta || r.flags.length > 0) && (
                <span className="wuwf-analytics__row-meta">
                  {r.chip && <span className={`wuwf-analytics__chip is-${r.chip.toLowerCase()}`}>{r.chip}</span>}
                  {r.meta && <span className="wuwf-analytics__muted">{r.meta}</span>}
                  {r.flags.map((f) => (
                    <span className="wuwf-analytics__flag" key={f}>
                      {f}
                    </span>
                  ))}
                </span>
              )}
            </th>
            <td data-label="Attention min">
              <span className="wuwf-analytics__att">
                <strong>{fmtNumber(minutes(r.attention.seconds))}</strong>
                <AttentionBar attention={r.attention} compact />
              </span>
            </td>
            <td data-label="Views">{shownCount(r.views)}</td>
            <td data-label={referrers ? 'Visits' : 'Quality'}>{referrers ? shownCount(r.visits ?? 0) : shownCount(r.qualityViews)}</td>
            <td data-label="Uniques">{shownCount(r.uniques)}</td>
            <td data-label="Avg. engaged">{r.avgEngaged === null ? '—' : fmtDuration(r.avgEngaged)}</td>
            {!referrersTab && <td data-label="Completion">{r.completion ?? '—'}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

export default ContentView
