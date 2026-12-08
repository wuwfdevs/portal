import { describe, expect, it } from 'vitest'

import { eventIcs, eventIcsHref, foldLine, icsOccurrences, icsText } from './ics'

const base = { id: 42, title: 'Jazz on the Bay', description: 'Bring a chair; free, all ages.', url: 'https://wuwf.org/community-calendar/event/jazz', location: 'Plaza de Luna, Pensacola' }
const now = new Date('2026-12-08T18:00:00Z')

describe('icsText', () => {
  it('escapes the characters RFC 5545 reserves', () => {
    expect(icsText('a;b,c\\d\ne')).toBe('a\\;b\\,c\\\\d\\ne')
  })
})

describe('foldLine', () => {
  it('leaves a short line alone and folds a long one at 75 octets', () => {
    expect(foldLine('SUMMARY:short')).toBe('SUMMARY:short')
    const folded = foldLine(`DESCRIPTION:${'x'.repeat(200)}`)
    const parts = folded.split('\r\n')
    expect(parts.length).toBeGreaterThan(2)
    for (const p of parts) expect(new TextEncoder().encode(p).length).toBeLessThanOrEqual(75)
    expect(parts.slice(1).every((p) => p.startsWith(' '))).toBe(true)
    expect(parts.map((p, i) => (i ? p.slice(1) : p)).join('')).toBe(`DESCRIPTION:${'x'.repeat(200)}`)
  })

  it('never splits a character that takes several bytes', () => {
    const line = `SUMMARY:${'é'.repeat(60)}`
    const folded = foldLine(line)
    expect(folded.split('\r\n').map((p, i) => (i ? p.slice(1) : p)).join('')).toBe(line)
  })
})

describe('eventIcs', () => {
  it('writes a one-time event in UTC, with the station offset applied', () => {
    const ics = eventIcs({ ...base, schedule: { kind: 'once', date: '2026-12-12', start: '19:30', end: '21:00' } }, now, 'wuwf.org')!
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).toContain('DTSTART:20261213T013000Z') // 7:30 p.m. Central Standard Time
    expect(ics).toContain('DTEND:20261213T030000Z')
    expect(ics).toContain('UID:event-42-2026-12-12-1930@wuwf.org')
    expect(ics).toContain('SUMMARY:Jazz on the Bay')
    expect(ics).toContain('LOCATION:Plaza de Luna\\, Pensacola')
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true)
  })

  it('writes no DTEND when the event has no end time', () => {
    const ics = eventIcs({ ...base, schedule: { kind: 'once', date: '2026-12-12', start: '10:00' } }, now, 'wuwf.org')!
    expect(ics).not.toContain('DTEND')
  })

  it('ends an event that runs past midnight on the next day', () => {
    const ics = eventIcs({ ...base, schedule: { kind: 'once', date: '2026-12-12', start: '22:00', end: '01:00' } }, now, 'wuwf.org')!
    expect(ics).toContain('DTEND:20261213T070000Z')
  })

  it('writes each date of a recurring event still to come, and none that has passed', () => {
    const schedule = { kind: 'weekly' as const, startDate: '2026-11-01', endDate: '2026-12-31', everyWeeks: 1, slots: [{ day: 6 as const, start: '09:00', end: '12:00' }] }
    const ics = eventIcs({ ...base, schedule }, now, 'wuwf.org')!
    expect(icsOccurrences(schedule, now).map((o) => o.date)).toEqual(['2026-12-12', '2026-12-19', '2026-12-26'])
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(3)
    expect(ics).not.toContain('20261205')
  })

  it('gives nothing for a past event or one whose dates could not be read', () => {
    expect(eventIcs({ ...base, schedule: { kind: 'once', date: '2026-11-01', start: '19:00' } }, now, 'wuwf.org')).toBeNull()
    expect(eventIcs({ ...base, schedule: { kind: 'listed' } }, now, 'wuwf.org')).toBeNull()
  })
})

describe('eventIcsHref', () => {
  it('is under the reserved calendar path', () => {
    expect(eventIcsHref(42)).toBe('/community-calendar/ics/42')
  })
})
