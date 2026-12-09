import { FellowshipHub } from '@/components/Fellowship/FellowshipHub'
import type { SectionsPageData } from '@/components/Page/SectionsPageView'
import type { FellowshipHubData } from '@/lib/fellowship/load'
import { fellowshipHref } from '@/lib/fellowship/route'
import { fellowshipPolicyOf } from '@/lib/shared-text'
import type { Page } from '@/payload-types'
import { getCachedGlobal } from '@/utilities/getGlobals'

import { RecordPageView } from './RecordPageView'

/**
 * A fellowship drawn with `page` (its own page in the Fellowship pages set, else the set's template), else the coded hub (`lib/page-templates`). Used by the fellowship's own
 * route and by a template's preview (`/_draft/pages/<id>/fellowships/<slug>`), so both draw it the same way.
 */
export async function FellowshipRecordPage({ data, draft, page }: { data: FellowshipHubData; draft: boolean; page: Page | null }) {
  const [settings, sharedText] = await Promise.all([getCachedGlobal('site-settings', 1)(), getCachedGlobal('shared-text', 0)()])
  const policy = settings?.independencePolicy && typeof settings.independencePolicy === 'object' ? settings.independencePolicy : null
  const independenceHref = policy?.slug ? `/${policy.slug}` : null
  const explanation = fellowshipPolicyOf(sharedText?.fellowshipPolicy)
  if (!page) return <FellowshipHub data={data} explanation={explanation} independenceHref={independenceHref} />
  return (
    <RecordPageView
      draft={draft}
      explanation={explanation}
      independenceHref={independenceHref}
      page={page as unknown as SectionsPageData}
      record={{ kind: 'fellowship', fellowship: data }}
      url={fellowshipHref(data.fellowship.slug ?? '', data.page)}
    />
  )
}
