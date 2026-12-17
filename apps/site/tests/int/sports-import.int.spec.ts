// @vitest-environment node
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { runImport } from '@/lib/sports/import'
import { payloadImportStore } from '@/lib/sports/payload-store'

// The schedule import against the real database, from calendar text.

const run = Date.now().toString(36)
const sportId = 9000 + (Date.now() % 900)
const gid = String(8_000_000 + (Date.now() % 900_000))
const teamName = `Imp Basketball ${run}`
let payload: Payload
let teamId: number | string
const ctx = { disableRevalidate: true }

const ics = (o: { start?: string; result?: string } = {}) => `BEGIN:VCALENDAR
BEGIN:VEVENT
UID:vcal_${gid}-goargos.com
DTSTART:${o.start ?? '20990109T180000Z'}
LOCATION:Pensacola\\, Fla. / PenAir Field House
SUMMARY:${o.result ? '[W] ' : ''}University of West Florida ${teamName} vs Queens - Fan Night
DESCRIPTION:x\\n${o.result ? `${o.result}\\n` : ''}
URL:https://goargos.com/calendar.aspx?game_id=${gid}&amp;sport_id=${sportId}
END:VEVENT
END:VCALENDAR`

const find = async () => (await payload.find({ collection: 'games', where: { athleticsGameId: { equals: gid } }, overrideAccess: true, depth: 0 })).docs[0] as Record<string, any>

describe('the schedule import, end to end', () => {
  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    teamId = (await payload.create({ collection: 'teams', data: { name: teamName, slug: `imp-${run}`, sport: 'Basketball', gender: 'women', kind: 'contest', athleticsSportId: sportId } as never, overrideAccess: true, context: ctx })).id
  }, 90_000)

  afterAll(async () => {
    await payload.delete({ collection: 'games', where: { athleticsGameId: { equals: gid } }, overrideAccess: true, context: ctx }).catch(() => undefined)
    await payload.delete({ collection: 'teams', id: teamId, overrideAccess: true, context: ctx }).catch(() => undefined)
  })

  const go = (text: string) => runImport(text, payloadImportStore(payload))

  it('creates the game, then reads it again as unchanged', async () => {
    expect(await go(ics())).toMatchObject({ created: 1, updated: 0, unchanged: 0, skipped: [] })
    const g = await find()
    expect(g).toMatchObject({ source: 'feed', opponent: 'Queens', venue: 'PenAir Field House', location: 'Pensacola, Fla.', status: 'scheduled', eventName: 'Fan Night' })
    expect(g.label).toBe(`${teamName} vs Queens, Jan 9, 2099`)
    expect(await go(ics())).toMatchObject({ created: 0, updated: 0, unchanged: 1 })
  })

  it('moves a rescheduled game, and finishes it with the score and outcome', async () => {
    expect(await go(ics({ start: '20990110T180000Z' }))).toMatchObject({ updated: 1 })
    expect((await find()).startsAt).toBe('2099-01-10T18:00:00.000Z')
    expect(await go(ics({ start: '20990110T180000Z', result: 'W 70-60' }))).toMatchObject({ updated: 1 })
    const g = await find()
    expect(g).toMatchObject({ status: 'final', result: { uwfScore: 70, opponentScore: 60, outcome: 'win' } })
  })

  it("keeps the desk's correction when the feed changes the same field, and flags it", async () => {
    const g = await find()
    await payload.update({ collection: 'games', id: g.id, data: { startsAt: '2099-01-10T19:30:00.000Z' }, overrideAccess: true, context: ctx })
    const r = await go(ics({ start: '20990111T180000Z', result: 'W 70-60' }))
    expect(r).toMatchObject({ updated: 1, flagged: 1 })
    expect(await find()).toMatchObject({ startsAt: '2099-01-10T19:30:00.000Z', needsReview: true })
  })
})
