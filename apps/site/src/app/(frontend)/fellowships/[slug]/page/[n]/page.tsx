import type { Metadata } from 'next'

import { draftMode } from 'next/headers'
import { notFound } from 'next/navigation'

import { FellowshipRecordPage } from '@/components/Templates/FellowshipRecordPage'
import { loadFellowshipHub } from '@/lib/fellowship/load'
import { fellowshipHref, fellowshipPageOf } from '@/lib/fellowship/route'
import { loadRecordPage } from '@/lib/page-templates/load'

// A later page of a fellowship's stories (the templates canvas, board 29e: the stories have a pager), on a fellowship drawn with a template. Page 1 is the hub's own address.
export const revalidate = 3600

type Args = { params: Promise<{ slug: string; n: string }> }

async function load({ params }: Args) {
  const { slug, n } = await params
  const page = fellowshipPageOf(n)
  const data = page ? await loadFellowshipHub(slug, page) : null
  return data && page && page <= data.totalPages ? data : null
}

export default async function FellowshipStoriesPage(args: Args) {
  const data = await load(args)
  if (!data) notFound()
  const { isEnabled: draft } = await draftMode()
  // The coded hub has no pager (it lists the newest only), so a fellowship drawn without a template has no later pages.
  const page = await loadRecordPage('fellowship', data.fellowship.id, draft)
  if (!page) notFound()
  return <FellowshipRecordPage data={data} draft={draft} page={page} />
}

export async function generateMetadata(args: Args): Promise<Metadata> {
  const data = await load(args)
  if (!data) return {}
  const title = `${data.fellowship.title} (page ${data.page})`
  return { title, alternates: { canonical: fellowshipHref(data.fellowship.slug ?? '', data.page) } }
}
