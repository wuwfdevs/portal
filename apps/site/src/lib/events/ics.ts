// An event as an iCalendar file (RFC 5545), for "Add to calendar". Pure: no Payload, no clock (callers pass `now`).
//
// Each occurrence still to come is its own VEVENT with times in UTC. A recurring event is written as its dates rather than an RRULE:
// the calendar's schedules (every N weeks on several days, the nth weekday every N months, a clock time past midnight) are already
// expanded by `expand`, and a list of dates reads the same in every calendar program, where an RRULE with a time zone does not.
// Nothing about who sent the event is written: only what its public page shows.

import { expand, isUpcoming, MAX_OCCURRENCES, occurrenceEnd, stationToday, addDays, zonedInstant, type Occurrence, type Schedule } from './schedule'

export interface IcsEvent {
  /** The event's id: with each occurrence's date and time it makes a stable UID, so re-importing the file updates rather than duplicates. */
  id: string | number
  title: string
  description: string | null
  /** The event's public page. */
  url: string
  location: string | null
  schedule: Schedule
}

/** The most occurrences one file carries: a daily event over two years is still a sensible file. */
export const ICS_MAX_OCCURRENCES = Math.min(MAX_OCCURRENCES, 400)

/** `20261108T013000Z` */
const stamp = (d: Date): string => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

/** Text as a property value: backslash, semicolon, comma and newline escaped (RFC 5545 §3.3.11). */
export function icsText(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n')
}

/** One content line, folded at 75 octets with a space starting each continuation (§3.1). Never splits a UTF-8 character. */
export function foldLine(line: string): string {
  const encoder = new TextEncoder()
  if (encoder.encode(line).length <= 75) return line
  const parts: string[] = []
  let current = ''
  let size = 0
  for (const char of line) {
    const bytes = encoder.encode(char).length
    const limit = parts.length === 0 ? 75 : 74
    if (size + bytes > limit) {
      parts.push(current)
      current = ''
      size = 0
    }
    current += char
    size += bytes
  }
  parts.push(current)
  return parts.join('\r\n ')
}

/** The occurrences a file carries: those that have not ended at `now`, soonest first. */
export function icsOccurrences(schedule: Schedule, now: Date): Occurrence[] {
  const today = stationToday(now)
  return expand(schedule, { from: addDays(today, -1), to: addDays(today, 731) })
    .filter((o) => isUpcoming(o, now))
    .slice(0, ICS_MAX_OCCURRENCES)
}

/** The whole file, or null when nothing is still to come (a past event, or a migrated one whose dates could not be read). */
export function eventIcs(event: IcsEvent, now: Date, host: string): string | null {
  const occurrences = icsOccurrences(event.schedule, now)
  if (occurrences.length === 0) return null
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//WUWF Public Media//Community calendar//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const o of occurrences) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:event-${event.id}-${o.date}-${o.start.replace(':', '')}@${host}`,
      `DTSTAMP:${stamp(now)}`,
      `DTSTART:${stamp(zonedInstant(o.date, o.start))}`,
      ...(o.end ? [`DTEND:${stamp(occurrenceEnd(o))}`] : []),
      `SUMMARY:${icsText(event.title)}`,
      ...(event.location ? [`LOCATION:${icsText(event.location)}`] : []),
      ...(event.description ? [`DESCRIPTION:${icsText(`${event.description}\n\n${event.url}`)}`] : [`DESCRIPTION:${icsText(event.url)}`]),
      `URL:${event.url}`,
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.map(foldLine).join('\r\n') + '\r\n'
}

/** Where an event's file is served. A route owns `/community-calendar/ics/` (`isReservedPath`), so no record can take it. */
export const ICS_PATH_PREFIX = '/community-calendar/ics/'
export const eventIcsHref = (id: string | number): string => `${ICS_PATH_PREFIX}${id}`
