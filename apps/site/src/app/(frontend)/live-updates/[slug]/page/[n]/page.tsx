import type { Metadata } from 'next'

import { notFound } from 'next/navigation'

import { LiveBlogView } from '@/components/Live/LiveBlogView'
import { liveBlogHref, loadLiveBlog } from '@/lib/live/load'

// The older updates of a long live blog: `/live-updates/<slug>/page/<n>` (n from 2). Refreshed like the blog's own page.
export const revalidate = 60

type Args = { params: Promise<{ slug: string; n: string }> }

const pageOf = (n: string): number | null => (/^[2-9]$|^[1-9]\d{1,3}$/.test(n) ? Number(n) : null)

export default async function LiveBlogOlderPage({ params }: Args) {
  const { slug, n } = await params
  const page = pageOf(n)
  const data = page ? await loadLiveBlog(slug, page) : null
  if (!data) notFound()
  return <LiveBlogView data={data} />
}

export async function generateMetadata({ params }: Args): Promise<Metadata> {
  const { slug, n } = await params
  const page = pageOf(n)
  const data = page ? await loadLiveBlog(slug, page) : null
  if (!data) return {}
  return { title: `${data.blog.title} (older updates, page ${page})`, alternates: { canonical: liveBlogHref(slug, page!) } }
}
