import { describe, expect, it } from 'vitest'

import { runImport, type ImportStore } from './import'
import type { StoredGame, TeamForImport } from './merge'

const ICS = `BEGIN:VEVENT
UID:vcal_1-goargos.com
DTSTART:20270109T180000Z
SUMMARY:University of West Florida Women's Basketball vs Queens
DESCRIPTION:x\\n
URL:https://goargos.com/calendar.aspx?game_id=1&amp;sport_id=10
END:VEVENT
BEGIN:VEVENT
UID:vcal_2-goargos.com
DTSTART:20270110T180000Z
SUMMARY:University of West Florida Rugby vs Queens
DESCRIPTION:x\\n
URL:https://goargos.com/calendar.aspx?game_id=2&amp;sport_id=77
END:VEVENT
BEGIN:VEVENT
UID:vcal_1-goargos.com
DTSTART:20270109T180000Z
SUMMARY:University of West Florida Women's Basketball vs Queens
DESCRIPTION:x\\n
URL:https://goargos.com/calendar.aspx?game_id=1&amp;sport_id=10
END:VEVENT`

describe('the schedule import', () => {
  it('creates once per game id, skips a sport with no team, and reports counts', async () => {
    const applied: string[] = []
    const store: ImportStore = {
      teams: async () => [{ id: 1, name: "Women's Basketball", kind: 'contest', athleticsSportId: 10 } as TeamForImport],
      games: async () => new Map<string, StoredGame>(),
      apply: async (p) => void applied.push(p.action),
    }
    const r = await runImport(ICS, store)
    expect(r).toMatchObject({ read: 3, created: 1, updated: 0, unchanged: 0, flagged: 0 })
    expect(r.skipped).toEqual([{ athleticsGameId: '2', reason: 'no team for sport 77' }])
    expect(applied).toEqual(['create'])
  })
})
