import type { Metadata } from 'next'

import configPromise from '@payload-config'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import { draftMode } from 'next/headers'

import { FellowshipHub } from '@/components/Fellowship/FellowshipHub'
import type { SectionsPageData } from '@/components/Page/SectionsPageView'
import { RecordPageView } from '@/components/Templates/RecordPageView'
import { loadRecordPage } from '@/lib/page-templates/load'
import { loadFellowshipHub } from '@/lib/fellowship/load'
import { fellowshipPolicyOf } from '@/lib/shared-text'
import { getCachedGlobal } from '@/utilities/getGlobals'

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
  const [settings, sharedText, template] = await Promise.all([getCachedGlobal('site-settings', 1)(), getCachedGlobal('shared-text', 0)(), loadRecordPage('fellowship', data.fellowship.id, draft)])
  const policy = settings?.independencePolicy && typeof settings.independencePolicy === 'object' ? settings.independencePolicy : null
  const independenceHref = policy?.slug ? `/${policy.slug}` : null
  const explanation = fellowshipPolicyOf(sharedText?.fellowshipPolicy)
  // The fellowship's own page in the Fellowship pages set, else the set's template, else the coded hub (`lib/page-templates`).
  if (template) {
    return (
      <RecordPageView
        draft={draft}
        explanation={explanation}
        independenceHref={independenceHref}
        page={template as unknown as SectionsPageData}
        record={{ kind: 'fellowship', fellowship: data }}
        url={`/fellowships/${slug}`}
      />
    )
  }
  return <FellowshipHub data={data} explanation={explanation} independenceHref={independenceHref} />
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
