import configPromise from '@payload-config'
import { getPayload } from 'payload'

import { eventIcs } from '@/lib/events/ics'
import { scheduleFromStored } from '@/lib/events/stored'
import { getServerSideURL } from '@/utilities/getURL'

// `/community-calendar/ics/<id>`: one published event as an iCalendar file, for "Add to calendar". Only what the event's public page
// shows is written (never who sent it). A draft, an unknown id or an event with nothing still to come answers 404.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^\d{1,12}$/.test(id)) return new Response('Not found', { status: 404 })
  const payload = await getPayload({ config: configPromise })
  const event = (
    await payload.find({
      collection: 'events',
      depth: 0,
      draft: false,
      limit: 1,
      overrideAccess: false,
      pagination: false,
      where: { id: { equals: Number(id) } },
      select: { title: true, teaser: true, path: true, schedule: true, venue: true },
    })
  ).docs[0]
  if (!event?.path) return new Response('Not found', { status: 404 })

  const site = getServerSideURL()
  const venue = event.venue ?? {}
  const location = [venue.name, venue.street, [venue.city, venue.state].filter(Boolean).join(', '), venue.zip].filter(Boolean).join(', ') || null
  const body = eventIcs(
    { id: event.id, title: event.title, description: event.teaser ?? null, url: `${site}${event.path}`, location, schedule: scheduleFromStored(event.schedule as never) },
    new Date(),
    new URL(site).hostname,
  )
  if (!body) return new Response('Not found', { status: 404 })
  const name = event.path.split('/').filter(Boolean).pop() || `event-${event.id}`
  return new Response(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${name.replace(/[^a-z0-9-]/gi, '')}.ics"`,
      // A file of dates still to come: an hour's cache keeps it from naming one that has passed for long.
      'Cache-Control': 'public, max-age=0, s-maxage=3600, stale-while-revalidate=600',
    },
  })
}
