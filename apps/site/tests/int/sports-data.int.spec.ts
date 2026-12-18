// @vitest-environment node
import { getPayload, type Payload } from 'payload'
import config from '@/payload.config'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

// The sports data model (teams, games, standings): the checks the pure rules cannot make.

const run = Date.now().toString(36)
let payload: Payload
const created: { collection: string; id: string | number }[] = []
const ctx = { disableRevalidate: true }

async function make<T extends { id: string | number }>(collection: string, data: Record<string, unknown>): Promise<T> {
  const doc = (await payload.create({ collection: collection as never, data: data as never, overrideAccess: true, context: ctx })) as unknown as T
  created.push({ collection, id: doc.id })
  return doc
}
const refused = (p: Promise<unknown>) => p.then(() => null, (e: { message: string; data?: { errors?: { message: string }[] } }) => [e.message, ...(e.data?.errors ?? []).map((x) => x.message)].join(' | '))

describe('sports data model', () => {
  let team: { id: string | number }
  let meetTeam: { id: string | number }

  beforeAll(async () => {
    payload = await getPayload({ config: await config })
    team = await make('teams', { name: `Women's Basketball ${run}`, slug: `wbb-${run}`, sport: 'Basketball', gender: 'women', kind: 'contest' })
    meetTeam = await make('teams', { name: `Track ${run}`, slug: `track-${run}`, sport: 'Track', gender: 'coed', kind: 'meet' })
  }, 90_000)

  afterAll(async () => {
    for (const { collection, id } of [...created].reverse()) await payload.delete({ collection: collection as never, id, overrideAccess: true, context: ctx }).catch(() => undefined)
  })

  it('writes the label, season and outcome on a final game', async () => {
    const g = await make<{ id: string | number; label?: string; seasonLabel?: string; result?: { outcome?: string } }>('games', {
      team: team.id, startsAt: '2027-01-09T18:00:00.000Z', opponent: 'Queens', homeAway: 'home', status: 'final', result: { uwfScore: 70, opponentScore: 60 },
    })
    expect(g.label).toBe("Women's Basketball ${run} vs Queens, Jan 9, 2027".replace('${run}', run))
    expect(g.seasonLabel).toBe('2026-27')
    expect(g.result?.outcome).toBe('win')
  })

  it('re-derives the outcome when a final score is corrected', async () => {
    const g = await make<{ id: string | number }>('games', { team: team.id, startsAt: '2027-01-20T18:00:00.000Z', opponent: 'Corrected', status: 'final', result: { uwfScore: 70, opponentScore: 60 } })
    const fixed = (await payload.update({ collection: 'games', id: g.id, data: { result: { uwfScore: 50, opponentScore: 60, outcome: 'win' } } as never, overrideAccess: true, context: ctx })) as { result?: { outcome?: string } }
    expect(fixed.result?.outcome).toBe('loss')
  })

  it('refuses a contest with no opponent, a final with no score, and a final meet with no summary', async () => {
    expect(await refused(payload.create({ collection: 'games', data: { team: team.id, startsAt: '2027-01-12T18:00:00.000Z' } as never, overrideAccess: true, context: ctx }))).toMatch(/opponent/i)
    expect(await refused(payload.create({ collection: 'games', data: { team: team.id, startsAt: '2027-01-12T18:00:00.000Z', opponent: 'X', status: 'final' } as never, overrideAccess: true, context: ctx }))).toMatch(/score/i)
    expect(await refused(payload.create({ collection: 'games', data: { team: meetTeam.id, startsAt: '2027-03-12T18:00:00.000Z', eventName: 'Invite', status: 'final' } as never, overrideAccess: true, context: ctx }))).toMatch(/summary/i)
  })

  it('keeps the feed id unique', async () => {
    const id = `vcal_${run}`
    await make('games', { team: team.id, startsAt: '2027-02-01T18:00:00.000Z', opponent: 'A', athleticsGameId: id })
    expect(await refused(payload.create({ collection: 'games', data: { team: team.id, startsAt: '2027-02-08T18:00:00.000Z', opponent: 'B', athleticsGameId: id } as never, overrideAccess: true, context: ctx }))).not.toBeNull()
  })

  it('is public to read and closed to writing without a signed-in editor', async () => {
    const read = await payload.find({ collection: 'teams', where: { id: { equals: team.id } }, overrideAccess: false })
    expect(read.docs).toHaveLength(1)
    expect(await refused(payload.create({ collection: 'teams', data: { name: 'No', slug: `no-${run}`, sport: 'x', gender: 'men', kind: 'contest' } as never, overrideAccess: false }))).not.toBeNull()
    expect(await refused(payload.create({ collection: 'games', data: { team: team.id, startsAt: '2027-02-01T18:00:00.000Z', opponent: 'Z' } as never, overrideAccess: false }))).not.toBeNull()
  })

  it('labels a standings table by conference and season', async () => {
    const s = await make<{ id: string | number; label?: string }>('standings', { team: team.id, seasonLabel: '2026-27', conference: 'ASUN', columns: [{ label: 'W' }, { label: 'L' }], rows: [{ school: 'West Florida', cells: [{ value: '5' }, { value: '2' }] }] })
    expect(s.label).toMatch(/ASUN/)
  })
})
