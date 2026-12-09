'use client'

import { ExternalLinkIcon, useLivePreviewContext } from '@payloadcms/ui'
import React from 'react'

import { PREVIEW_ON_PARAM } from '@/lib/page-templates/preview'

/**
 * The page's preview button (Payload's, replaced). A template is previewed at a record's address, so the button says which ("Preview on Local News", board 29f); the record is the
 * page's "Preview with" choice, else the default (`lib/page-templates/preview-target.ts`), named on the preview link. Every other page keeps Payload's plain icon button.
 */
export function PreviewOn() {
  const { previewURL } = useLivePreviewContext()
  if (!previewURL) return null
  const on = new URL(previewURL, 'http://admin.invalid').searchParams.get(PREVIEW_ON_PARAM)?.trim()
  if (!on) {
    return (
      <a aria-label="Preview" className="preview-btn" href={previewURL} id="preview-button" rel="noopener" target="_blank" title="Preview">
        <ExternalLinkIcon />
      </a>
    )
  }
  return (
    <a className="btn btn--style-secondary btn--size-small btn--icon-style-without-border btn--withoutPopup wuwf-preview-on" href={previewURL} id="preview-button" rel="noopener" target="_blank">
      <span className="btn__content">
        <span className="btn__label">Preview on {on}</span>
        <span className="btn__icon">
          <ExternalLinkIcon />
        </span>
      </span>
    </a>
  )
}

export default PreviewOn
