import type { Field, FieldHook } from 'payload'

import { isMediaRights, rightsFromCredit } from '../lib/network/outbound/rights'

/**
 * "May other stations republish this?" on a picture or an audio file (`CDS-DISTRIBUTION.md`, section 4). When WUWF shares a story with public
 * radio, a picture or file answered No or Not known goes out restricted: the story travels, the file does not.
 *
 * Left empty, it is answered once, on save: a picture from its credit and source (a wire or photo agency's No, anything else Yes, an unknown
 * credit included, owner 2026-12-10; `rightsFromCredit`), an audio file Yes (WUWF's own recordings). An editor's answer is never changed.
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
        ? 'When WUWF shares a story with public radio, a picture answered No or Not known is sent restricted, so other stations do not receive it. Left empty, it is answered from the credit: a wire or photo agency\'s (AP, Getty, Reuters...) No, anything else Yes. Choose No or Not known for a picture WUWF may not pass on.'
        : 'When WUWF shares a story with public radio, audio answered No or Not known is sent restricted, so other stations and the NPR app do not play it. WUWF\'s own recordings are Yes.',
  },
})
