import { formBuilderPlugin } from '@payloadcms/plugin-form-builder'
import { nestedDocsPlugin } from '@payloadcms/plugin-nested-docs'
import { redirectsPlugin } from '@payloadcms/plugin-redirects'
import { seoPlugin } from '@payloadcms/plugin-seo'
import { searchPlugin } from '@payloadcms/plugin-search'
import { Plugin } from 'payload'
import { fieldRequires, requirePermission } from '@/access/permissions'
import { revalidateRedirects } from '@/hooks/revalidateRedirects'
import { GenerateTitle, GenerateURL } from '@payloadcms/plugin-seo/types'
import { FixedToolbarFeature, HeadingFeature, lexicalEditor } from '@payloadcms/richtext-lexical'
import { searchFields } from '@/search/fieldOverrides'
import { beforeSyncWithSearch } from '@/search/beforeSync'

import { Page, Post } from '@/payload-types'
import { getServerSideURL } from '@/utilities/getURL'

const generateTitle: GenerateTitle<Post | Page> = ({ doc }) => {
  return doc?.title ? `${doc.title} | WUWF` : 'WUWF Public Media'
}

const generateURL: GenerateURL<Post | Page> = ({ doc }) => {
  const url = getServerSideURL()

  return doc?.path ? `${url}${doc.path}` : url
}

export const plugins: Plugin[] = [
  redirectsPlugin({
    collections: ['pages', 'posts'],
    overrides: {
      // A redirect reroutes a live URL, so changing one is publishing.
      access: {
        read: () => true,
        create: requirePermission('content.publish'),
        update: requirePermission('content.publish'),
        delete: requirePermission('content.publish'),
      },
      // @ts-expect-error - This is a valid override, mapped fields don't resolve to the same type
      fields: ({ defaultFields }) => {
        return defaultFields.map((field) => {
          if ('name' in field && field.name === 'from') {
            return {
              ...field,
              admin: {
                description: 'You will need to rebuild the website when changing this field.',
              },
            }
          }
          return field
        })
      },
      hooks: {
        afterChange: [revalidateRedirects],
      },
    },
  }),
  nestedDocsPlugin({
    collections: ['categories'],
    generateURL: (docs) => docs.reduce((url, doc) => `${url}/${doc.slug}`, ''),
  }),
  seoPlugin({
    generateTitle,
    generateURL,
  }),
  formBuilderPlugin({
    fields: {
      payment: false,
    },
    formOverrides: {
      access: {
        read: () => true,
        create: requirePermission('content.write'),
        update: requirePermission('content.write'),
        delete: requirePermission('content.write'),
      },
      fields: ({ defaultFields }) => {
        const fields = defaultFields.map((field) => {
          if ('name' in field && field.name === 'confirmationMessage') {
            return {
              ...field,
              editor: lexicalEditor({
                features: ({ rootFeatures }) => {
                  return [
                    ...rootFeatures,
                    FixedToolbarFeature(),
                    HeadingFeature({ enabledHeadingSizes: ['h1', 'h2', 'h3', 'h4'] }),
                  ]
                },
              }),
            }
          }
          return field
        })
        // A form's responses, listed on the form (Pages > Forms), so staff read them where they made the form. A join stores nothing; the
        // forms are public (a page draws them), so the list is staff-only by field access as well as by the responses' own access.
        return [
          ...fields,
          {
            name: 'responses',
            type: 'join',
            collection: 'form-submissions',
            on: 'form',
            defaultSort: '-createdAt',
            defaultLimit: 25,
            access: { read: fieldRequires('content.write') },
            admin: { allowCreate: false, defaultColumns: ['createdAt'], description: 'What people sent through this form, newest first.' },
          },
        ]
      },
    },
  }),
  searchPlugin({
    // Board 27: stories (and episodes), shows and programs, and short video. Drafts never reach the index.
    collections: ['posts', 'productions', 'clips'],
    beforeSync: beforeSyncWithSearch,
    searchOverrides: {
      fields: ({ defaultFields }) => {
        return [...defaultFields, ...searchFields]
      },
    },
  }),
]
