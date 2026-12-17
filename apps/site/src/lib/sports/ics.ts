/**
 * A small reader for the iCalendar text the athletics site publishes (`calendar.ashx/calendar.ics`). Pure: text in, events out.
 * It reads only what that feed uses: folded lines, `\,` `\;` `\n` `\\` escapes, `DTSTART`/`DTEND` as UTC date-times or all-day dates.
 */

export interface IcsEvent {
  uid: string
  summary: string
  description: string
  location: string
  url: string
  /** ISO instant, or `YYYY-MM-DD` for an all-day event. */
  start: string
  end: string | null
  allDay: boolean
}

const unescapeText = (s: string) => s.replace(/\\([nN,;\\])/g, (_m, c: string) => (c === 'n' || c === 'N' ? '\n' : c))
const decodeAmp = (s: string) => s.replace(/&amp;/g, '&')

function parseWhen(name: string, value: string): { value: string; allDay: boolean } | null {
  const v = value.trim()
  if (/VALUE=DATE(;|$)/.test(name) || /^\d{8}$/.test(v)) {
    const m = /^(\d{4})(\d{2})(\d{2})$/.exec(v)
    return m ? { value: `${m[1]}-${m[2]}-${m[3]}`, allDay: true } : null
  }
  const m = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(v)
  return m ? { value: `${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}.000Z`, allDay: false } : null
}

export function parseIcs(text: string): IcsEvent[] {
  const lines = text.replace(/\r\n?/g, '\n').replace(/\n[ \t]/g, '').split('\n')
  const events: IcsEvent[] = []
  let cur: Record<string, { name: string; value: string }> | null = null
  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') cur = {}
    else if (line === 'END:VEVENT') {
      if (cur) {
        const start = cur.DTSTART ? parseWhen(cur.DTSTART.name, cur.DTSTART.value) : null
        const end = cur.DTEND ? parseWhen(cur.DTEND.name, cur.DTEND.value) : null
        if (cur.UID && start) {
          events.push({
            uid: cur.UID.value.trim(),
            summary: unescapeText(cur.SUMMARY?.value ?? '').trim(),
            description: unescapeText(cur.DESCRIPTION?.value ?? ''),
            location: unescapeText(cur.LOCATION?.value ?? '').trim(),
            url: decodeAmp(cur.URL?.value ?? '').trim(),
            start: start.value,
            end: end?.value ?? null,
            allDay: start.allDay,
          })
        }
      }
      cur = null
    } else if (cur) {
      const i = line.indexOf(':')
      if (i > 0) {
        const name = line.slice(0, i)
        cur[name.split(';')[0]!] = { name, value: line.slice(i + 1) }
      }
    }
  }
  return events
}
