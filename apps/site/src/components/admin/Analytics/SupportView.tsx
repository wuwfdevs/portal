import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { countLabel } from '@/lib/analytics-rollup/thresholds'
import { compareLabel, rangeLabel } from '@/lib/analytics-screen/range'
import { fmtNumber, niceScale } from '@/lib/analytics-screen/report'
import {
  ARRIVAL_NOTE,
  fmtPerThousand,
  RATE_RULE,
  SUPPORT_MEASURE_LABEL,
  SUPPORT_MEASURES,
  SUPPORT_NOTE,
  SURGE_RULE,
  type RateGroup,
  type SupportChart,
  type SupportRow,
  type SurgePanel,
} from '@/lib/analytics-screen/support'
import { hrefWith, screenParamsOf, type ScreenParams } from '@/lib/analytics-screen/url'

import { AnalyticsFrame } from './Frame'
import { Notice, Panel, Segmented } from './parts'
import { Toolbar } from './Toolbar'

/**
 * Analytics > Support (`/admin/analytics/support`): which stories and places lead people toward giving ("Analytics › Support" board). The
 * funnel from an appeal to the donation form, form clicks by day against their 28-day usual with surge days marked, what came before the
 * clicks on a surge day, the content that led to support and the appeal click rate by place, format and visitor frequency. The site sees the
 * click to the donation form, never the gift. Figures come from `lib/analytics-screen/load.ts` (`loadSupportScreen`); this file only draws.
 */

const FAILED: Record<string, string> = {
  today: "today's figures (PostHog did not answer)",
  names: 'titles, sections and authors',
}

export async function SupportView(props: AdminViewServerProps) {
  return (
    <AnalyticsFrame intro="Which stories and places lead people toward giving." props={props} title="Support">
      {async () => {
        const params = screenParamsOf(props.searchParams as Record<string, unknown>)
        const { loadSupportScreen, SUPPORT_TABLE_ROWS } = await import('@/lib/analytics-screen/load')
        const screen = await loadSupportScreen(params).catch(() => null)
        if (!screen) return <Notice tone="error">The figures could not be loaded. Try again in a few minutes.</Notice>
        const base = `${props.payload.config.routes.admin}/analytics/support`
        const { choices } = screen
        const { range } = choices
        return (
          <>
            <Toolbar
              base={base}
              compareLabel={compareLabel(range)}
              earliest={screen.earliest}
              environment={choices.environment}
              exportHref={hrefWith('/api/analytics/export/support', params, {})}
              label={rangeLabel(range)}
              params={params}
              posthogUrl={screen.posthogUrl}
              today={screen.today}
            />

            {choices.environment === 'preview' && <Notice>Showing staging’s figures, not the public site’s.</Notice>}
            {!screen.hasData && (
              <Notice>
                {screen.rollupOn
                  ? 'No figures for this range yet. Each day is added the night after; Chartbeat’s history has no support figures.'
                  : 'No figures for this range. The nightly rollup is not switched on here (ANALYTICS_ROLLUP), so only today can be shown.'}
              </Notice>
            )}
            {screen.failed.length > 0 && <Notice tone="error">Not available right now: {screen.failed.map((f) => FAILED[f] ?? f).join('; ')}. The rest is shown.</Notice>}

            <ul aria-label="From an appeal to the donation form" className="wuwf-analytics__tiles is-five">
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
                  items={SUPPORT_MEASURES.map((m) => ({ key: m, label: SUPPORT_MEASURE_LABEL[m], href: hrefWith(base, params, { chart: m === 'form' ? null : m }), current: choices.chart === m }))}
                  label="Chart"
                />
              }
              id="support-chart-title"
              title={`${choices.chart === 'form' ? 'Clicks to the donation form' : 'Appeal clicks'}, by ${screen.chart.grain}`}
            >
              <SupportBars base={base} chart={screen.chart} params={params} selected={choices.day} />
              <p className="wuwf-analytics__muted wuwf-analytics__small">{SURGE_RULE}</p>
              {screen.surgeDays.length > 0 ? (
                <nav aria-label="Surge days" className="wuwf-analytics__surge-days">
                  <span>Surge days:</span>
                  {screen.surgeDays.map((d) =>
                    d.day === choices.day ? (
                      <span aria-current="true" key={d.day}>
                        {d.label} ({d.clicks} clicks)
                      </span>
                    ) : (
                      <a href={`${hrefWith(base, params, { day: d.day })}#surge`} key={d.day}>
                        {d.label} ({d.clicks} clicks)
                      </a>
                    ),
                  )}
                </nav>
              ) : (
                <p className="wuwf-analytics__muted wuwf-analytics__small">No surge days in this range.</p>
              )}
            </Panel>

            {screen.surge && <SurgeDetail base={base} panel={screen.surge} params={params} />}

            <section aria-labelledby="led-title" className="wuwf-analytics__panel wuwf-analytics__table-panel">
              <div className="wuwf-analytics__table-head">
                <h2 id="led-title">Stories that led to support</h2>
                <Segmented
                  items={SUPPORT_MEASURES.map((m) => ({ key: m, label: SUPPORT_MEASURE_LABEL[m], href: hrefWith(base, params, { rank: m === 'form' ? null : m }), current: choices.rank === m }))}
                  label="Rank by"
                />
              </div>
              <LedTable rank={choices.rank} rows={screen.table.slice(0, SUPPORT_TABLE_ROWS)} />
              {screen.table.length > SUPPORT_TABLE_ROWS && (
                <p className="wuwf-analytics__muted wuwf-analytics__small">
                  The first {SUPPORT_TABLE_ROWS} of {fmtNumber(screen.table.length)}. Export CSV has them all.
                </p>
              )}
              <p className="wuwf-analytics__muted wuwf-analytics__small wuwf-analytics__table-note">{RATE_RULE}</p>
            </section>

            <div className="wuwf-analytics__groups is-three">
              {screen.rates.map((g) => (
                <RateList group={g} key={g.key} />
              ))}
            </div>

            <p className="wuwf-analytics__notice wuwf-analytics__note">
              <svg aria-hidden="true" height="16" viewBox="0 0 16 16" width="16">
                <circle cx="8" cy="8" fill="none" r="6.5" stroke="currentColor" strokeWidth="1.4" />
                <path d="M8 7v4.5M8 4.6v.1" stroke="currentColor" strokeLinecap="round" strokeWidth="1.6" />
              </svg>
              <span>{SUPPORT_NOTE}</span>
            </p>
          </>
        )
      }}
    </AnalyticsFrame>
  )
}

const GRAIN_WORD: Record<SupportChart['grain'], string> = { day: 'Day', week: 'Week of', month: 'Month' }

/** Bars per day (or week, or month), the 28-day usual as a dashed mark on each day, surge days darker and linked to their detail. */
function SupportBars({ chart, base, params, selected }: { chart: SupportChart; base: string; params: ScreenParams; selected: string | null }) {
  if (!(chart.max > 0)) return <p className="wuwf-analytics__muted">{chart.measure === 'form' ? 'No clicks to the donation form in this range.' : 'No appeal clicks in this range.'}</p>
  const { top, ticks } = niceScale(chart.max)
  const every = Math.max(1, Math.ceil(chart.bars.length / 9))
  const unit = chart.measure === 'form' ? 'clicks to the form' : 'appeal clicks'
  const usualNow = [...chart.bars].reverse().find((b) => b.usual !== null)?.usual ?? null
  return (
    <>
      <div aria-hidden="true" className="wuwf-analytics__chart wuwf-analytics__support-chart">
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
          {chart.bars.map((b, i) => {
            const surge = b.surges.length > 0
            const isSelected = selected !== null && b.surges.includes(selected)
            const bar = (
              <>
                {b.usual !== null && <i className="wuwf-analytics__usual" style={{ bottom: `calc(24px + ${(b.usual / top).toFixed(4)} * (100% - 24px))` }} />}
                <span className={`wuwf-analytics__bar${surge ? ' is-surge' : ''}${isSelected ? ' is-selected' : ''}`} style={{ height: `${(b.value / top) * 100}%` }} />
                <span className="wuwf-analytics__chart-label">{i % every === 0 ? b.label : ''}</span>
              </>
            )
            const title = `${b.label}: ${countLabel(b.value)} ${unit}${surge ? ' (surge)' : ''}`
            return surge ? (
              <a className="wuwf-analytics__chart-col" href={`${hrefWith(base, params, { day: b.surges[0]! })}#surge`} key={b.key} tabIndex={-1} title={title}>
                {bar}
              </a>
            ) : (
              <div className="wuwf-analytics__chart-col" key={b.key} title={title}>
                {bar}
              </div>
            )
          })}
        </div>
      </div>
      <ul className="wuwf-analytics__key">
        <li>
          <i aria-hidden="true" style={{ background: 'var(--wuwf-series-seen)' }} />
          {chart.measure === 'form' ? 'Clicks to the form' : 'Appeal clicks'}
        </li>
        {chart.measure === 'form' && (
          <li>
            <i aria-hidden="true" style={{ background: 'var(--wuwf-series-form)' }} />
            Surge day
          </li>
        )}
        {chart.grain === 'day' && (
          <li>
            <i aria-hidden="true" className="wuwf-analytics__usual-key" />
            28-day usual{usualNow !== null ? `: ${(Math.round(usualNow * 10) / 10).toFixed(1)} a day` : ''}
          </li>
        )}
      </ul>
      <details className="wuwf-analytics__figures">
        <summary>Show the figures</summary>
        <table className="wuwf-analytics__table">
          <thead>
            <tr>
              <th scope="col">{GRAIN_WORD[chart.grain]}</th>
              <th scope="col">{chart.measure === 'form' ? 'Clicks to the form' : 'Appeal clicks'}</th>
              {chart.grain === 'day' && <th scope="col">28-day usual</th>}
              {chart.measure === 'form' && <th scope="col">Surge</th>}
            </tr>
          </thead>
          <tbody>
            {chart.bars.map((b) => (
              <tr key={b.key}>
                <th scope="row">{b.label}</th>
                <td>{countLabel(b.value)}</td>
                {chart.grain === 'day' && <td>{b.usual === null ? '—' : (Math.round(b.usual * 10) / 10).toFixed(1)}</td>}
                {chart.measure === 'form' && <td>{b.surges.length ? (chart.grain === 'day' ? 'Yes' : `${b.surges.length} ${b.surges.length === 1 ? 'day' : 'days'}`) : ''}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  )
}

function SurgeDetail({ panel, base, params }: { panel: SurgePanel; base: string; params: ScreenParams }) {
  return (
    <section aria-labelledby="surge-title" className="wuwf-analytics__surge" id="surge">
      <div className="wuwf-analytics__surge-head">
        <div>
          <span className="wuwf-analytics__eyebrow">Surge</span>
          <h2 id="surge-title">{panel.heading}</h2>
        </div>
        {(panel.weekday || panel.usual) && (
          <p>
            {panel.weekday}
            {panel.weekday && panel.usual && <br />}
            {panel.usual && <span className={panel.weekday ? 'wuwf-analytics__muted wuwf-analytics__small' : undefined}>{panel.usual}</span>}
          </p>
        )}
        <a className="wuwf-analytics__small" href={hrefWith(base, params, { day: null })}>
          Close
        </a>
      </div>
      <div className="wuwf-analytics__surge-body">
        <div>
          <h3>What people read, heard or watched before clicking</h3>
          <p className="wuwf-analytics__muted wuwf-analytics__small">Content and pages seen in the same visit, before the click. A visit can include more than one item.</p>
          {panel.content.length ? (
            <table className="wuwf-analytics__table">
              <thead>
                <tr>
                  <th scope="col">Content</th>
                  <th scope="col">Visits</th>
                  <th scope="col">Share of clicks</th>
                </tr>
              </thead>
              <tbody>
                {panel.content.map((c) => (
                  <tr key={c.key}>
                    <th scope="row">
                      <span className="wuwf-analytics__title">{c.adminHref ? <a href={c.adminHref}>{c.title}</a> : c.title}</span>
                      {(c.chip || c.meta) && (
                        <span className="wuwf-analytics__row-meta">
                          {c.chip && <span className={`wuwf-analytics__chip is-${c.chip.toLowerCase()}`}>{c.chip}</span>}
                          {c.meta && <span className="wuwf-analytics__muted">{c.meta}</span>}
                        </span>
                      )}
                    </th>
                    <td data-label="Visits">{c.visits}</td>
                    <td data-label="Share of clicks">
                      {c.share === null ? (
                        '—'
                      ) : (
                        <span className="wuwf-analytics__rate">
                          <span aria-hidden="true" className="wuwf-analytics__share-bar">
                            <span style={{ width: `${Math.min(100, Math.round(c.share * 100))}%` }} />
                          </span>
                          {Math.round(c.share * 100)}%
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="wuwf-analytics__muted">No story, episode, clip or page was seen before the clicks that day: the visits went straight to the Give page.</p>
          )}
        </div>
        <div>
          <h3>How those visits arrived</h3>
          {panel.arrival.length ? (
            <dl className="wuwf-analytics__shares">
              {panel.arrival.map((r) => (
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
          ) : (
            <p className="wuwf-analytics__muted">Fewer than 10 visits clicked through: not shown.</p>
          )}
          <p className="wuwf-analytics__muted wuwf-analytics__small">{ARRIVAL_NOTE}</p>
        </div>
      </div>
    </section>
  )
}

function LedTable({ rows, rank }: { rows: SupportRow[]; rank: 'form' | 'appeal' }) {
  if (!rows.length) return <p className="wuwf-analytics__muted">{rank === 'form' ? 'No visit went from a story to the donation form in this range.' : 'No appeal was clicked in this range.'}</p>
  return (
    <table className="wuwf-analytics__table wuwf-analytics__content-table">
      <thead>
        <tr>
          <th scope="col">Content</th>
          <th scope="col">Appeal seen</th>
          <th aria-sort={rank === 'appeal' ? 'descending' : undefined} scope="col">
            Clicked
          </th>
          <th aria-sort={rank === 'form' ? 'descending' : undefined} scope="col">
            To form
          </th>
          <th scope="col">Per 1,000 views</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row">
              <span className="wuwf-analytics__title">{r.adminHref ? <a href={r.adminHref}>{r.title}</a> : r.title}</span>
              {(r.chip || r.meta) && (
                <span className="wuwf-analytics__row-meta">
                  {r.chip && <span className={`wuwf-analytics__chip is-${r.chip.toLowerCase()}`}>{r.chip}</span>}
                  {r.meta && <span className="wuwf-analytics__muted">{r.meta}</span>}
                </span>
              )}
            </th>
            <td data-label="Appeal seen">{countLabel(r.seen)}</td>
            <td data-label="Clicked">{rank === 'appeal' ? <strong>{countLabel(r.clicked)}</strong> : countLabel(r.clicked)}</td>
            <td data-label="To form">{rank === 'form' ? <strong>{countLabel(r.toForm)}</strong> : countLabel(r.toForm)}</td>
            <td data-label="Per 1,000 views">{fmtPerThousand(r.perThousand)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function RateList({ group }: { group: RateGroup }) {
  // A rate's bar is against the highest rate; a share's bar is the share itself.
  const top = group.measure === 'share' ? 1 : Math.max(0, ...group.rows.map((r) => r.rate ?? 0))
  return (
    <Panel id={`rate-${group.key}`} title={group.title}>
      {group.rows.length ? (
        <dl className="wuwf-analytics__shares">
          {group.rows.map((r) => (
            <div key={r.value}>
              <dt>
                {r.label}
                <span className="wuwf-analytics__muted wuwf-analytics__small wuwf-analytics__sub">{r.sub}</span>
              </dt>
              <dd>
                {r.rate === null ? (
                  <span className="wuwf-analytics__muted wuwf-analytics__small">{r.held}</span>
                ) : (
                  <>
                    <span aria-hidden="true" className="wuwf-analytics__share-bar">
                      <span style={{ width: `${top > 0 ? Math.round((r.rate / top) * 100) : 0}%` }} />
                    </span>
                    <strong>{group.measure === 'share' ? `${Math.round(r.rate * 100)}%` : `${(Math.round(r.rate * 1000) / 10).toFixed(1)}%`}</strong>
                  </>
                )}
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="wuwf-analytics__muted">{group.empty}</p>
      )}
    </Panel>
  )
}

export default SupportView
