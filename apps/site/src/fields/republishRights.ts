import type { Field, FieldHook } from 'payload'

import { isMediaRights, rightsFromCredit } from '../lib/network/outbound/rights'

/**
 * "May other stations republish this?" on a picture or an audio file (`CDS-DISTRIBUTION.md`, section 4). When WUWF shares a story with public
 * radio, a picture or file answered No or Unknown goes out restricted: the story travels, the file does not.
 *
 * Left empty, it is answered once, on save: a picture from its credit and source (WUWF's own Yes, a wire or photo agency's No, anything else
 * Unknown; `rightsFromCredit`), an audio file Yes (WUWF's own recordings). An editor's answer is never changed.
 */

const answerPicture: FieldHook = ({ value, siblingData, originalDoc }) => {
  if (isMediaRights(value)) return value
  if (isMediaRights(originalDoc?.rights)) return originalDoc.rights
  return rightsFromCredit(siblingData?.credit ?? originalDoc?.credit, siblingData?.source ?? originalDoc?.source)
}

const answerAudio: FieldHook = ({ value, originalDoc }) => (isMediaRights(value) ? value : isMediaRights(originalDoc?.rights) ? originalDoc.rights : 'yes')

export const republishRightsField = (kind: 'picture' | 'audio'): Field => ({
  name: 'rights',
  type: 'select',
  label: 'May other stations republish this?',
  options: [
    { label: 'Yes', value: 'yes' },
    { label: 'No', value: 'no' },
    { label: 'Not known', value: 'unknown' },
  ],
  hooks: { beforeChange: [kind === 'picture' ? answerPicture : answerAudio] },
  admin: {
    description:
      kind === 'picture'
        ? 'When WUWF shares a story with public radio, a picture answered No or Not known is sent restricted, so other stations do not receive it. Left empty, it is answered from the credit: WUWF\'s own work Yes, a wire or photo agency\'s (AP, Getty, Reuters...) No, anything else Not known.'
        : 'When WUWF shares a story with public radio, audio answered No or Not known is sent restricted, so other stations and the NPR app do not play it. WUWF\'s own recordings are Yes.',
  },
})
