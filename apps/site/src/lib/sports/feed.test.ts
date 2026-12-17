import { describe, expect, it } from 'vitest'

import { toFeedGame } from './feed'
import { parseIcs } from './ics'

const ICS = `BEGIN:VCALENDAR
BEGIN:VEVENT
UID:vcal_10792-goargos.com
DTSTART:20261118T000000Z
DTEND:20261118T020000Z
LOCATION:Pensacola\\, Fla., PenAir Field House
SUMMARY:[W] University of West Florida Men's Basketball vs Wisconsin Green Bay - Greek Night | Sneakerhead
  Night
DESCRIPTION:[W] University of West Florida Men's Basketball vs Wisconsin Green Bay - Greek Night\\nW 87-69\\nStreaming Video: https://www.espn.com/watch/player/_/id/b15d9f5f\\nTickets: https://events.hometownticketing.com/boxoffice/uwf/abc==\\n
URL:https://goargos.com/calendar.aspx?game_id=10792&amp;sport_id=4
END:VEVENT
BEGIN:VEVENT
UID:vcal_10679-goargos.com
DTSTART;VALUE=DATE:20261119
DTEND;VALUE=DATE:20261121
LOCATION:Columbus\\, Ga. 
SUMMARY:[N] University of West Florida Women's Swimming and Diving at Small College Championship Cup
DESCRIPTION:[N] University of West Florida Women's Swimming and Diving at Small College Championship Cup\\n 1st of 14 Teams\\n
URL:https://goargos.com/calendar.aspx?game_id=10679&amp;sport_id=14
END:VEVENT
BEGIN:VEVENT
UID:vcal_10706-goargos.com
DTSTART:20261120T000000Z
LOCATION:Fort Myers\\, Fla. / Alico Arena
SUMMARY:[L] University of West Florida Women's Volleyball vs Jacksonville
DESCRIPTION:[L] University of West Florida Women's Volleyball vs Jacksonville\\nL 0-3\\n
URL:https://goargos.com/calendar.aspx?game_id=10706&amp;sport_id=16
END:VEVENT
BEGIN:VEVENT
UID:vcal_1-goargos.com
DTSTART:20270110T000000Z
SUMMARY:University of West Florida Women's Golf  Battle at Bentwater
DESCRIPTION:University of West Florida Women's Golf  Battle at Bentwater\\n
URL:https://goargos.com/calendar.aspx?game_id=1&amp;sport_id=12
END:VEVENT
BEGIN:VEVENT
UID:vcal_2-goargos.com
DTSTART:20270111T000000Z
SUMMARY:[W] University of West Florida Football at West Georgia
DESCRIPTION:[W] University of West Florida Football at West Georgia\\nW 10-24\\n
URL:https://goargos.com/calendar.aspx?game_id=2&amp;sport_id=2
END:VEVENT
END:VCALENDAR`

const names = ["Men's Basketball", "Women's Swimming and Diving", "Women's Volleyball", "Women's Golf", 'Football']
const games = parseIcs(ICS).map((e) => toFeedGame(e, names))

describe('the calendar reader', () => {
  it('reads folded lines, escapes, and the ampersand in the url', () => {
    const e = parseIcs(ICS)
    expect(e).toHaveLength(5)
    expect(e[0]!.summary).toBe("[W] University of West Florida Men's Basketball vs Wisconsin Green Bay - Greek Night | Sneakerhead Night")
    expect(e[0]!.url).toBe('https://goargos.com/calendar.aspx?game_id=10792&sport_id=4')
    expect(e[0]!.location).toBe('Pensacola, Fla., PenAir Field House')
    expect(e[1]!.allDay).toBe(true)
  })
})

describe('a calendar entry read as a game', () => {
  it('reads a home win: id, sport, opponent, note, score, links', () => {
    const g = games[0]!
    expect(g).toMatchObject({ athleticsGameId: '10792', sportId: 4, opponent: 'Wisconsin Green Bay', note: 'Greek Night | Sneakerhead Night', homeAway: 'home', startsAt: '2026-11-18T00:00:00.000Z' })
    expect(g.result).toEqual({ tag: 'W', uwfScore: 87, opponentScore: 69 })
    expect(g.streamUrl).toBe('https://www.espn.com/watch/player/_/id/b15d9f5f')
    expect(g.ticketsUrl).toContain('hometownticketing')
    expect(g.problems).toEqual([])
  })

  it('reads a meet: all day at noon UTC, the last day not the day after, and the placing', () => {
    const g = games[1]!
    expect(g).toMatchObject({ allDay: true, startsAt: '2026-11-19T12:00:00.000Z', endsAt: '2026-11-20T12:00:00.000Z', homeAway: 'away', opponent: 'Small College Championship Cup', placement: 1, fieldSize: 14 })
    expect(g.result).toBeNull()
  })

  it('splits a venue after " / ", and calls a "vs" away from Pensacola neutral', () => {
    expect(games[2]).toMatchObject({ location: 'Fort Myers, Fla.', venue: 'Alico Arena', homeAway: 'neutral' })
    expect(games[2]!.result).toEqual({ tag: 'L', uwfScore: 0, opponentScore: 3 })
  })

  it('does not mistake the "at" in a golf event name for an away game', () => {
    expect(games[3]).toMatchObject({ homeAway: null, opponent: 'Battle at Bentwater' })
  })

  it('drops a streaming link that is only a search page', () => {
    const [e] = parseIcs(`BEGIN:VEVENT
UID:vcal_5-goargos.com
DTSTART:20261120T000000Z
SUMMARY:University of West Florida Football vs X
DESCRIPTION:t\nStreaming Video: https://www.espn.com/search/_/q/west florida/o/watch\n
URL:https://goargos.com/calendar.aspx?game_id=5&amp;sport_id=2
END:VEVENT`)
    expect(toFeedGame(e!, ['Football']).streamUrl).toBeNull()
  })

  it('refuses a result line that disagrees with its own tag', () => {
    expect(games[4]!.result).toBeNull()
    expect(games[4]!.problems[0]).toMatch(/does not fit/)
  })
})
