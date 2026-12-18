import { ValidationError, type CollectionBeforeChangeHook, type CollectionConfig } from 'payload'

import { requirePermission } from '../../access/permissions'
import { GAME_STATUSES, GAME_STATUS_LABELS, type GameStatus } from '../../lib/sports/state'
import { validateHttpsUrl } from '../../lib/sports/links'
import { outcomeIsStale, prepareGame, progressChanged, type GameDraft } from '../../lib/sports/rules'
import { revalidateSports, revalidateSportsDelete } from './hooks'

const idOf = (v: unknown): string | number | null =>
  v && typeof v === 'object' && 'id' in v ? (v as { id: string | number }).id : typeof v === 'string' || typeof v === 'number' ? v : null

/** The fields a game is checked on, read from the incoming data over what is stored (a partial update sends only what changed). */
function draftOf(data: Record<string, any>, original: Record<string, any> | undefined): GameDraft {
  const pick = <K extends string>(k: K) => (k in data ? data[k] : original?.[k])
  return {
    startsAt: pick('startsAt'),
    endsAt: pick('endsAt'),
    opponent: pick('opponent'),
    eventName: pick('eventName'),
    homeAway: pick('homeAway'),
    status: pick('status') as GameStatus | undefined,
    seasonLabel: pick('seasonLabel'),
    result: pick('result'),
    meet: pick('meet'),
  }
}

/**
 * Checks the game (`lib/sports/rules`), fills its label, its season and a final's outcome, and moves `statusUpdatedAt` when the status or score changed: the clock
 * the score strip reads to stop calling a silent game live (`lib/sports/state`). Written by the import and by the desk through the same path.
 */
const prepare: CollectionBeforeChangeHook = async ({ data, originalDoc, req }) => {
  const teamId = idOf(data.team ?? originalDoc?.team)
  if (teamId === null) throw new ValidationError({ collection: 'games', errors: [{ message: 'A game belongs to a team.', path: 'team' }] }, req.t)
  const team = await req.payload.findByID({ collection: 'teams', id: teamId, depth: 0, overrideAccess: true, req })

  const before = originalDoc ? draftOf({}, originalDoc) : null
  let after = draftOf(data, originalDoc)
  if (outcomeIsStale(before, after)) after = { ...after, result: { ...after.result, outcome: null } }
  const prepared = prepareGame({ name: team.name, kind: team.kind === 'meet' ? 'meet' : 'contest' }, after)
  if (prepared.problems.length) {
    throw new ValidationError({ collection: 'games', errors: prepared.problems }, req.t)
  }

  data.label = prepared.label
  data.seasonLabel = prepared.seasonLabel
  if (prepared.outcome && after.status === 'final') data.result = { ...(after.result ?? {}), outcome: prepared.outcome }
  if (progressChanged(before, after)) data.statusUpdatedAt = new Date().toISOString()
  if (typeof data.athleticsGameId === 'string' && data.athleticsGameId.trim() === '') data.athleticsGameId = null
  return data
}

/**
 * One game, meet or match. Written by the schedule import and corrected or completed by the desk; `source` and the review fields say which, so a feed change
 * never silently overwrites a desk correction (`lockedFields`, `needsReview`; the merge is built with the import). Public data, no drafts, for the reason on Teams.
 */
export const Games: CollectionConfig = {
  slug: 'games',
  labels: { singular: 'Game', plural: 'Games' },
  access: {
    read: () => true,
    create: requirePermission('content.write'),
    update: requirePermission('content.write'),
    delete: requirePermission('content.publish'),
  },
  admin: {
    useAsTitle: 'label',
    defaultColumns: ['label', 'status', 'startsAt', 'source', 'needsReview'],
    listSearchableFields: ['label', 'opponent', 'eventName'],
    description: 'A game, meet or match. The schedule comes from the athletics site; the desk corrects it and adds what the site does not carry.',
  },
  defaultSort: '-startsAt',
  hooks: { beforeChange: [prepare], afterChange: [revalidateSports], afterDelete: [revalidateSportsDelete] },
  fields: [
    { name: 'team', type: 'relationship', relationTo: 'teams', required: true, index: true },
    { name: 'startsAt', type: 'date', required: true, index: true, admin: { date: { pickerAppearance: 'dayAndTime' }, description: 'In Central time. For an all-day event, tick "All day" and choose 12:00 a.m.' } },
    { name: 'allDay', type: 'checkbox', defaultValue: false, admin: { description: 'No start time (many meets and tournaments): readers see the date only.' } },
    { name: 'endsAt', type: 'date', admin: { date: { pickerAppearance: 'dayAndTime' }, description: 'Optional. For a meet or tournament that runs more than one day.' } },
    {
      type: 'row',
      fields: [
        { name: 'opponent', type: 'text', admin: { width: '50%', description: 'As a reader says it: "Queens", "Florida Gulf Coast". Required for a head-to-head team.' } },
        { name: 'eventName', type: 'text', admin: { width: '50%', description: 'The meet or the occasion: "Tiger Invitational", "Greek Night". Required for a meet team.' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'homeAway',
          type: 'select',
          defaultValue: 'home',
          options: [
            { label: 'Home', value: 'home' },
            { label: 'Away', value: 'away' },
            { label: 'Neutral site', value: 'neutral' },
          ],
          admin: { width: '34%' },
        },
        { name: 'venue', type: 'text', admin: { width: '33%', description: '"PenAir Field House".' } },
        { name: 'location', type: 'text', admin: { width: '33%', description: '"Pensacola, Fla."' } },
      ],
    },
    { name: 'isConference', type: 'checkbox', defaultValue: false, admin: { description: 'A conference game (the athletics schedule stars these).' } },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'scheduled',
      index: true,
      options: GAME_STATUSES.map((value) => ({ label: GAME_STATUS_LABELS[value], value })),
      admin: { position: 'sidebar', description: 'Live shows only while someone keeps it updated. After about 25 minutes of silence readers are sent to the game center instead.' },
    },
    { name: 'statusUpdatedAt', type: 'date', admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' }, description: 'Set when the status or score last changed.' } },
    {
      name: 'result',
      type: 'group',
      admin: { description: 'For a head-to-head game. A final game needs both scores; the outcome fills itself from them.' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'uwfScore', type: 'number', min: 0, admin: { width: '33%', step: 1, description: 'West Florida.' } },
            { name: 'opponentScore', type: 'number', min: 0, admin: { width: '33%', step: 1, description: 'The opponent.' } },
            {
              name: 'outcome',
              type: 'select',
              options: [
                { label: 'Win', value: 'win' },
                { label: 'Loss', value: 'loss' },
                { label: 'Tie', value: 'tie' },
              ],
              admin: { width: '34%', description: 'Leave empty to follow the score. Set it for a forfeit.' },
            },
          ],
        },
        { name: 'note', type: 'text', admin: { description: 'A short note: "OT", "2 OT", "Rain-shortened".' } },
        {
          name: 'periods',
          type: 'array',
          label: 'Score by period',
          admin: { description: 'Halves, quarters, innings or sets, in order. The box score and the game header read it.' },
          fields: [
            { name: 'label', type: 'text', required: true, admin: { width: '34%', description: '"1st", "OT", "7th".' } },
            { name: 'uwf', type: 'number', required: true, min: 0, admin: { width: '33%', step: 1 } },
            { name: 'opponent', type: 'number', required: true, min: 0, admin: { width: '33%', step: 1 } },
          ],
        },
      ],
    },
    {
      name: 'meet',
      type: 'group',
      admin: { description: 'For a meet team: a result is a place and a line, not a score.' },
      fields: [
        { name: 'summary', type: 'text', admin: { description: 'The result in a line: "Women 4th of 12 · Men 7th of 11". Required once a meet is final.' } },
        { name: 'placement', type: 'number', min: 1, admin: { step: 1, description: 'West Florida\'s place, where there is one. Optional.' } },
        { name: 'fieldSize', type: 'number', min: 1, admin: { step: 1, description: 'How many teams competed. Optional.' } },
      ],
    },
    {
      name: 'media',
      type: 'group',
      label: 'How to watch and listen',
      admin: { description: 'Which of the five situations this game is in. Readers see what is true for this game and nothing about the others.' },
      fields: [
        {
          name: 'mode',
          type: 'select',
          defaultValue: 'none',
          options: [
            { label: 'Video on WUWF (WUWF streams it)', value: 'wuwf-video' },
            { label: 'Authorized embed (a rights holder\'s player on our page)', value: 'embed' },
            { label: 'External broadcast (video elsewhere, link out)', value: 'external' },
            { label: 'Audio only on WUWF', value: 'audio' },
            { label: 'No broadcast (scores and coverage only)', value: 'none' },
          ],
        },
        { name: 'externalUrl', type: 'text', validate: validateHttpsUrl, admin: { description: 'Where the other broadcaster shows it. Prefer the game\'s own page over a search page.' } },
        { name: 'externalLabel', type: 'text', admin: { description: 'Who: "ESPN+", "ASUN Network". Shown on the link.' } },
        { name: 'embedUrl', type: 'text', validate: validateHttpsUrl, admin: { description: 'Only for an authorized embed. Follows the site\'s embed rule: approved hosts, click to load.' } },
        { name: 'audioChannel', type: 'text', admin: { description: 'The Listen live channel that carries the call, by its name in Listen live settings. Leave empty until the station has one.' } },
      ],
    },
    {
      name: 'gameDay',
      type: 'group',
      label: 'If you are going',
      admin: { description: 'What a fan needs on the day. Typed by the desk from the athletics site; leave a line empty and it is not shown.' },
      fields: [
        { name: 'doors', type: 'text', admin: { description: 'When doors open: "6:00 p.m.".' } },
        { name: 'parking', type: 'text', admin: { description: '"Lots H and J, free after 5:00".' } },
        { name: 'students', type: 'text', admin: { description: '"Free with ID".' } },
      ],
    },
    { name: 'ticketsUrl', type: 'text', validate: validateHttpsUrl, admin: { description: 'Where to buy tickets. The athletics site sells them; WUWF only links.' } },
    {
      name: 'liveBlog',
      type: 'relationship',
      relationTo: 'posts',
      filterOptions: { format: { equals: 'live' } },
      admin: { description: 'The live blog that carries this game\'s updates. The game center shows its updates; nothing new is typed here.' },
    },
    {
      type: 'collapsible',
      label: 'Box score',
      admin: { initCollapsed: true, description: 'The tables for the game center and a story\'s box score. Imported from the official box score, or entered by the desk. Never both: say which.' },
      fields: [
        { name: 'boxScore', type: 'json', admin: { description: 'Tables as { title, columns, rows }. Filled by the import; edit only to correct.' } },
        {
          name: 'boxScoreSource',
          type: 'select',
          options: [
            { label: 'Official (from the athletics site)', value: 'official' },
            { label: 'Entered by the WUWF desk', value: 'desk' },
          ],
          admin: { description: 'Readers are told which. A desk box score is never labeled official.' },
        },
        { name: 'boxScoreUpdatedAt', type: 'date', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' } } },
      ],
    },
    {
      type: 'collapsible',
      label: 'Source and review',
      admin: { initCollapsed: true, description: 'Where this game came from, and what the desk has taken over from the feed.' },
      fields: [
        {
          name: 'source',
          type: 'select',
          required: true,
          defaultValue: 'desk',
          options: [
            { label: 'Imported from the athletics site', value: 'feed' },
            { label: 'Entered by the WUWF desk', value: 'desk' },
          ],
        },
        { name: 'athleticsGameId', type: 'text', unique: true, index: true, admin: { description: 'The athletics site\'s own id for the game (the game_id in its calendar). The import matches on it.' } },
        { name: 'seasonLabel', type: 'text', index: true, admin: { description: '"2026-27". Filled from the date when empty.' } },
        {
          name: 'lockedFields',
          type: 'select',
          hasMany: true,
          options: [
            { label: 'Start time', value: 'startsAt' },
            { label: 'Venue and location', value: 'venue' },
            { label: 'Status', value: 'status' },
            { label: 'Score', value: 'result' },
            { label: 'How to watch and listen', value: 'media' },
          ],
          admin: { description: 'Fields the desk has corrected. The import will not overwrite them; it flags the game for review instead.' },
        },
        { name: 'needsReview', type: 'checkbox', defaultValue: false, index: true, admin: { description: 'The feed changed something the desk had locked, or something looks wrong.' } },
        { name: 'reviewNote', type: 'textarea', admin: { rows: 2, description: 'What differs. Cleared with the flag.' } },
        { name: 'feedValues', type: 'json', admin: { readOnly: true, description: 'The last values the feed gave, kept beside the desk\'s so a correction is never lost.' } },
        { name: 'feedSeenAt', type: 'date', admin: { readOnly: true, date: { pickerAppearance: 'dayAndTime' }, description: 'When the import last saw this game.' } },
      ],
    },
    { name: 'label', type: 'text', index: true, admin: { hidden: true } },
  ],
}
