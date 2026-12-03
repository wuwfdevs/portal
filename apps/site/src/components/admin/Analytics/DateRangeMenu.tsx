'use client'

import { useRouter } from 'next/navigation'
import React, { useEffect, useId, useRef, useState } from 'react'

import { dayCount, isDay } from '@/lib/analytics-rollup/days'
import { COMPARE_LABEL, COMPARES, MAX_RANGE_DAYS, monthLabel, PRESET_LABEL, PRESETS, parseRange, spanLabel, type Compare, type Preset } from '@/lib/analytics-screen/range'
import { hrefWith, type ScreenParams } from '@/lib/analytics-screen/url'

/**
 * The date button and its menu ("Date range menu" board): presets on the left, two months to pick a custom range (a start day, then an end
 * day), "Compare with" and Apply. Nothing changes until Apply, which puts the range in the address; the server checks it again
 * (`parseRange`). Escape or Cancel closes it and puts focus back on the button. The choices are a draft that starts from the address each time
 * the menu opens, so a cancelled choice is never applied later and back and forward are followed.
 */

interface Props {
  base: string
  params: ScreenParams
  today: string
  earliest: string | null
  label: string
  compareLabel: string | null
  /** Whether the menu offers "Compare with" (the Support screen keeps it too). */
  withCompare?: boolean
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']

function monthDays(year: number, month: number): (string | null)[] {
  const first = new Date(Date.UTC(year, month - 1, 1)).getUTCDay()
  const count = new Date(Date.UTC(year, month, 0)).getUTCDate()
  const cells: (string | null)[] = Array.from({ length: first }, () => null)
  for (let d = 1; d <= count; d++) cells.push(`${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}`)
  return cells
}

const shiftMonth = (ym: { y: number; m: number }, n: number) => {
  const i = ym.y * 12 + (ym.m - 1) + n
  return { y: Math.floor(i / 12), m: (i % 12) + 1 }
}

export function DateRangeMenu({ base, params, today, earliest, label, compareLabel, withCompare = true }: Props) {
  const router = useRouter()
  const current = parseRange(params, today, earliest)
  const [open, setOpen] = useState(false)
  const [preset, setPreset] = useState<Preset | 'custom'>(current.preset)
  const [from, setFrom] = useState(current.from)
  const [to, setTo] = useState<string | null>(current.to)
  const [compare, setCompare] = useState<Compare>(current.compare)
  const [right, setRight] = useState({ y: Number(current.to.slice(0, 4)), m: Number(current.to.slice(5, 7)) })
  const button = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDivElement>(null)
  const id = useId()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    const onClick = (e: MouseEvent) => {
      if (dialog.current && !dialog.current.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onClick)
    dialog.current?.querySelector<HTMLElement>('[aria-pressed="true"], button')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onClick)
    }
  }, [open])

  // Each opening starts from the range in the address, never from a draft left by Cancel or Escape (or from an older address).
  const toggle = () => {
    if (!open) {
      setPreset(current.preset)
      setFrom(current.from)
      setTo(current.to)
      setCompare(current.compare)
      setRight({ y: Number(current.to.slice(0, 4)), m: Number(current.to.slice(5, 7)) })
    }
    setOpen((o) => !o)
  }

  const choosePreset = (p: Preset) => {
    const r = parseRange({ range: p }, today, earliest)
    setPreset(p)
    setFrom(r.from)
    setTo(r.to)
    setRight({ y: Number(r.to.slice(0, 4)), m: Number(r.to.slice(5, 7)) })
  }

  const chooseDay = (day: string) => {
    setPreset('custom')
    // First click starts a range; the second ends it (or starts again if it is earlier).
    if (to !== null || day < from) {
      setFrom(day)
      setTo(null)
    } else if (dayCount(from, day) <= MAX_RANGE_DAYS) setTo(day)
  }

  const apply = () => {
    const end = to ?? from
    const changes =
      preset === 'custom' ? { from, to: end, compare: compare === 'previous' ? null : compare } : { range: preset, compare: compare === 'previous' ? null : compare }
    setOpen(false)
    router.push(hrefWith(base, params, changes))
  }

  const end = to ?? from
  const months = [shiftMonth(right, -1), right]
  const chosenDays = dayCount(from, end)

  return (
    <div className="wuwf-analytics__date">
      <button aria-controls={id} aria-expanded={open} aria-haspopup="dialog" className="wuwf-analytics__control" onClick={toggle} ref={button} type="button">
        <svg aria-hidden="true" height="14" viewBox="0 0 14 14" width="14">
          <rect fill="none" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.4" width="12" x="1" y="2.5" />
          <path d="M1 6h12M4.5 1v3M9.5 1v3" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
        <strong>{label}</strong>
        {compareLabel && <span className="wuwf-analytics__muted">{compareLabel}</span>}
        <svg aria-hidden="true" height="10" viewBox="0 0 10 10" width="10">
          <path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </svg>
      </button>
      {open && (
        <div aria-label="Date range" aria-modal="false" className="wuwf-analytics__menu wuwf-analytics__range-menu" id={id} ref={dialog} role="dialog">
          <div className="wuwf-analytics__range-body">
            <div className="wuwf-analytics__presets" role="group" aria-label="Presets">
              {PRESETS.map((p) => (
                <button aria-pressed={preset === p} key={p} onClick={() => choosePreset(p)} type="button">
                  {PRESET_LABEL[p]}
                </button>
              ))}
            </div>
            <div className="wuwf-analytics__calendars">
              <div className="wuwf-analytics__calendar-head">
                <button aria-label="Previous months" className="wuwf-analytics__icon-button" onClick={() => setRight((r) => shiftMonth(r, -1))} type="button">
                  <svg aria-hidden="true" height="12" viewBox="0 0 12 12" width="12">
                    <path d="M7.5 3 4.5 6 7.5 9" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                </button>
                <div aria-live="polite">
                  <strong>{spanLabel(from, end)}</strong>{' '}
                  <span className="wuwf-analytics__muted">
                    · {chosenDays} {chosenDays === 1 ? 'day' : 'days'}
                  </span>
                </div>
                <button
                  aria-label="Next months"
                  className="wuwf-analytics__icon-button"
                  disabled={`${right.y}-${String(right.m).padStart(2, '0')}` >= today.slice(0, 7)}
                  onClick={() => setRight((r) => shiftMonth(r, 1))}
                  type="button"
                >
                  <svg aria-hidden="true" height="12" viewBox="0 0 12 12" width="12">
                    <path d="M4.5 3 7.5 6 4.5 9" fill="none" stroke="currentColor" strokeWidth="1.5" />
                  </svg>
                </button>
              </div>
              <div className="wuwf-analytics__months">
                {months.map(({ y, m }) => (
                  <div className="wuwf-analytics__month" key={`${y}-${m}`}>
                    <div className="wuwf-analytics__month-name">{monthLabel(y, m)}</div>
                    <div className="wuwf-analytics__days">
                      {WEEKDAYS.map((w, i) => (
                        <span aria-hidden="true" className="wuwf-analytics__weekday" key={i}>
                          {w}
                        </span>
                      ))}
                      {monthDays(y, m).map((d, i) =>
                        d === null ? (
                          <span key={`blank-${i}`} />
                        ) : (
                          <button
                            aria-label={spanLabel(d, d)}
                            aria-pressed={d === from || d === end}
                            className={d >= from && d <= end ? 'is-in' : undefined}
                            data-edge={d === from || d === end ? 'true' : undefined}
                            disabled={d > today || !isDay(d)}
                            key={d}
                            onClick={() => chooseDay(d)}
                            type="button"
                          >
                            {Number(d.slice(8))}
                          </button>
                        ),
                      )}
                    </div>
                  </div>
                ))}
              </div>
              <p className="wuwf-analytics__muted wuwf-analytics__small">
                Click a start day, then an end day. Ranges reach back as far as the data does, including imported Chartbeat history.
              </p>
            </div>
          </div>
          <div className="wuwf-analytics__range-foot">
            {withCompare ? (
              <label>
                Compare with{' '}
                <select onChange={(e) => setCompare(e.target.value as Compare)} value={compare}>
                  {COMPARES.map((c) => (
                    <option key={c} value={c}>
                      {COMPARE_LABEL[c]}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <span />
            )}
            <div className="wuwf-analytics__range-actions">
              <button
                className="btn btn--style-secondary btn--size-medium"
                onClick={() => {
                  setOpen(false)
                  button.current?.focus()
                }}
                type="button"
              >
                Cancel
              </button>
              <button className="btn btn--style-primary btn--size-medium" onClick={apply} type="button">
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
