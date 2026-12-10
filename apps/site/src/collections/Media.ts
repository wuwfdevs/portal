import type { CollectionConfig } from 'payload'

import {
  FixedToolbarFeature,
  InlineToolbarFeature,
  lexicalEditor,
} from '@payloadcms/richtext-lexical'
import path from 'path'
import { fileURLToPath } from 'url'

import { anyone } from '../access/anyone'
import { requireAnyPermission, requirePermission } from '../access/permissions'
import { republishRightsField } from '../fields/republishRights'
import { legacyBox } from '../fields/legacy'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export const Media: CollectionConfig = {
  slug: 'media',
  // Staff call the library's images pictures (the Audio and Video libraries sit beside it).
  labels: { singular: 'Picture', plural: 'Pictures' },
  folders: true,
  access: {
    // Corporate support may add pictures (a sponsor's artwork for a placement); changing or deleting what is in the library stays with editorial staff.
    create: requireAnyPermission('content.write', 'sponsorship.manage'),
    delete: requirePermission('content.write'),
    read: anyone,
    update: requirePermission('content.write'),
  },
  admin: {
    // The library is searched by name, alt text and credit; each is indexed so the search stays fast on thousands of files.
    listSearchableFields: ['filename', 'alt', 'credit'],
  },
  fields: [
    {
      name: 'alt',
      type: 'text',
      index: true,
      admin: { description: 'What the picture shows, for people who cannot see it. A story can override this where the same picture is used differently.' },
      //required: true,
    },
    {
      name: 'credit',
      type: 'text',
      index: true,
      admin: { description: 'Who made it, e.g. "Photo: Jane Doe / WUWF". A story can override this for one use.' },
    },
    {
      name: 'source',
      type: 'text',
      admin: { description: 'Where it came from or who owns the rights, when that is not the same as the credit.' },
    },
    republishRightsField('picture'),
    {
      name: 'caption',
      type: 'richText',
      editor: lexicalEditor({
        features: ({ rootFeatures }) => {
          return [...rootFeatures, FixedToolbarFeature(), InlineToolbarFeature()]
        },
      }),
    },
    legacyBox([
        {
          name: 'sourceUrl',
          type: 'text',
          unique: true,
          index: true,
          access: { update: () => false },
          admin: {
            description:
              'The address this file was copied from. The import matches on it, so a picture used in many stories is stored once and a re-run cannot duplicate it. Cannot be changed once set.',
          },
        },
      ]),
  ],
  upload: {
    // Upload to the public/media directory in Next.js making them publicly accessible even outside of Payload
    staticDir: path.resolve(dirname, '../../public/media'),
    adminThumbnail: 'thumbnail',
    focalPoint: true,
    imageSizes: [
      {
        name: 'thumbnail',
        width: 300,
      },
      {
        name: 'square',
        width: 500,
        height: 500,
      },
      {
        name: 'small',
        width: 600,
      },
      {
        name: 'medium',
        width: 900,
      },
      {
        name: 'large',
        width: 1400,
      },
      {
        name: 'xlarge',
        width: 1920,
      },
      {
        name: 'og',
        width: 1200,
        height: 630,
        crop: 'center',
      },
      // The two crops NPR's Local Headlines asks for (CDS-DISTRIBUTION.md, section 1): 16:9 for NPR.org (shown at most 470 x 263, so
      // 1200 wide is sharp at twice that) and a square of 1080 for the NPR app. Both follow the focal point.
      {
        name: 'wide',
        width: 1200,
        height: 675,
      },
      {
        name: 'squareLarge',
        width: 1080,
        height: 1080,
      },
    ],
  },
}

