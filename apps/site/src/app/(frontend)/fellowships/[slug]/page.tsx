import type { Metadata } from 'next'

import configPromise from '@payload-config'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { draftMode } from 'next/headers'

import { FellowshipRecordPage } from '@/components/Templates/FellowshipRecordPage'
import { loadRecordPage } from '@/lib/page-templates/load'
import { loadFellowshipHub } from '@/lib/fellowship/load'

// A fellowship's hub. Agreements have terms, so the page also refreshes on a schedule; editing the fellowship or an
// agreement revalidates it at once (hooks/revalidateUnderwriting).
export const revalidate = 3600

type Args = { params: Promise<{ slug: string }> }

export async function generateStaticParams() {
  const payload = await getPayload({ config: configPromise })
  const result = await payload.find({ collection: 'fellowships', limit: 200, overrideAccess: false, pagination: false, select: { slug: true } })
  return result.docs.filter((d): d is typeof d & { slug: string } => typeof d.slug === 'string').map(({ slug }) => ({ slug }))
}

export default async function FellowshipPage({ params }: Args) {
  const { slug } = await params
  const data = await loadFellowshipHub(slug)
  if (!data) notFound()

  const { isEnabled: draft } = await draftMode()
  // The fellowship's own page in the Fellowship pages set, else the set's template, else the coded hub (`lib/page-templates`).
  return <FellowshipRecordPage data={data} draft={draft} page={await loadRecordPage('fellowship', data.fellowship.id, draft)} />
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug } = await params
  const data = await loadFellowshipHub(slug)
  if (!data) return {}
  return {
    title: data.fellowship.title,
    description: data.fellowship.summary ?? undefined,
  }
}
