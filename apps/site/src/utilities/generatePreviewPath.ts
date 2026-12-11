import { PreviewSearchParams } from '@/app/(frontend)/next/preview/route'
import { templatePreviewTarget } from '@/lib/page-templates/preview-target'
import { draftPreviewPath } from '@/lib/paths'
import { PREVIEW_ON_PARAM } from '@/lib/page-templates/preview'
import { PayloadRequest } from 'payload'

type Props = {
  collection: 'posts' | 'pages'
  /** What the admin has of the document: its address if it has one, else its id (a draft that was never published). */
  data: { id?: string | number | null; path?: string | null; isHome?: boolean | null } | null | undefined
  req: PayloadRequest
}

/** The preview address: the document's own path when it has one; the home page; or a draft-only address by id. */
export const generatePreviewPath = ({ collection, data }: Props): string | null => {
  let target: string | null = null
  if (data?.path) target = data.path
  else if (collection === 'pages' && data?.isHome) target = '/'
  else if (data?.id !== undefined && data?.id !== null) target = draftPreviewPath(collection, data.id)
  return target ? previewRouteFor(target) : null
}

/** The preview route that turns on draft mode for a signed-in editor and sends them to `target`. */
const previewRouteFor = (target: string, on?: string): string => {
  const encoded = target === '/' ? '/' : target.split('/').map(encodeURIComponent).join('/')
  const encodedParams = new URLSearchParams({
    path: encoded,
    previewSecret: process.env.PREVIEW_SECRET || '',
  } satisfies PreviewSearchParams)
  // The record a template is previewed with, for the template's notice ("Previewing on Local News", `components/admin/Templates/TemplateNotice`); the route does not read it.
  if (on) encodedParams.set(PREVIEW_ON_PARAM, on)
  return `/next/preview?${encodedParams.toString()}`
}

/**
 * The preview address of a page: a page in a template set has no address of its own, so it is previewed at a record's (`lib/page-templates/preview.ts`); any other page as
 * `generatePreviewPath` says. Payload asks again after every save, so the preview follows the page's "Preview with" choice.
 */
export const generatePagePreviewPath = async ({ data, req }: Omit<Props, 'collection'> & { data: Record<string, unknown> | null | undefined }): Promise<string | null> => {
  const target = await templatePreviewTarget(req.payload, data).catch(() => null)
  if (target) return previewRouteFor(target.address, target.name)
  return generatePreviewPath({ collection: 'pages', data: data as Props['data'], req })
}

/**
 * The preview address of a visualization: its own page in the site, for signed-in staff only (`/data-preview/<id>`). It shows the draft, with
 * any staged dataset version, and says what is missing before it can be published. It is not a draft-mode preview of a story: a visualization has
 * no address of its own for readers.
 */
export const generateDataPreviewPath = ({ data }: { data: { id?: string | number | null } | null | undefined; req: PayloadRequest }): string | null =>
  data?.id !== undefined && data?.id !== null ? `/data-preview/${data.id}` : null
