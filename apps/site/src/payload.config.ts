import { postgresAdapter } from '@payloadcms/db-postgres'
import sharp from 'sharp'
import path from 'path'
import { buildConfig, PayloadRequest } from 'payload'
import { fileURLToPath } from 'url'

import { sectionBlockDefinitions } from './blocks/sections/registry'
import { analyticsDaysSchema } from './db/analyticsDays'
import { analyticsRollupTask } from './jobs/analyticsRollup'
import { cdsSyncTask } from './jobs/cdsSync'
import { placementCountsSchema } from './db/placementCounts'
import { storyEmbeddingsSchema } from './db/storyEmbeddings'
import { ArchiveItems } from './collections/ArchiveItems'
import { AudienceProfiles } from './collections/AudienceProfiles'
import { Memberships } from './collections/Memberships'
import { MemberFeeds } from './collections/MemberFeeds'
import { Seasons } from './collections/Seasons'
import { GameUpdates } from './collections/Sports/GameUpdates'
import { Games } from './collections/Sports/Games'
import { SportsSignups } from './collections/Sports/SportsSignups'
import { Standings } from './collections/Sports/Standings'
import { Teams } from './collections/Sports/Teams'
import { Audio } from './collections/Audio'
import { Datasets } from './collections/Data/Datasets'
import { DatasetVersions } from './collections/Data/DatasetVersions'
import { Visualizations } from './collections/Data/Visualizations'
import { Categories } from './collections/Categories'
import { Media } from './collections/Media'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { Sections } from './collections/Sections'
import { NetworkItems } from './collections/Network/NetworkItems'
import { NetworkSources } from './collections/Network/NetworkSources'
import { CdsDeliveries } from './collections/Network/CdsDeliveries'
import { Users } from './collections/Users'
import { Video } from './collections/Video'
import { Contributors } from './collections/Contributors'
import { Sites } from './collections/Sites'
import { Clips } from './collections/Clips'
import { Artists } from './collections/Artists'
import { Performances } from './collections/Performances'
import { EventCategories } from './collections/Events/EventCategories'
import { EventSubmissionImages } from './collections/Events/EventSubmissionImages'
import { SubmissionRateLimits } from './collections/Events/SubmissionRateLimits'
import { Events } from './collections/Events/Events'
import { LiveUpdates } from './collections/Live/LiveUpdates'
import { PlacementItems } from './collections/PlacementItems'
import { PortalSignIns } from './collections/PortalSignIns'
import { PublishingIdentities } from './collections/PublishingIdentities'
import {
  Fellowships,
  Productions,
  Series,
  Sponsors,
  UnderwritingAgreements,
} from './collections/Underwriting'
import { Footer } from './Footer/config'
import { Header } from './Header/config'
import { SiteSettings } from './globals/SiteSettings'
import { ListenLive } from './globals/ListenLive'
import { SponsorshipSettings } from './globals/SponsorshipSettings'
import { GivingSettings } from './globals/GivingSettings'
import { SharedText } from './globals/SharedText'
import { SiteBanner } from './globals/SiteBanner'
import { plugins } from './plugins'
import { adminNavGroups } from './plugins/adminNav'
import { storagePlugin } from './plugins/storage'
import { defaultLexical } from '@/fields/defaultLexical'
import { getServerSideURL } from './utilities/getURL'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default buildConfig({
  admin: {
    components: {
      // The `BeforeLogin` component renders a message that you see while logging into your admin panel.
      // Feel free to delete this at any time. Simply remove the line below.
      beforeLogin: ['@/components/BeforeLogin'],
      // The station's wordmark on the sign-in screen and its mark in the navigation (`components/admin/Brand`).
      graphics: { Logo: '@/components/admin/Brand/Logo#AdminLogo', Icon: '@/components/admin/Brand/Icon#AdminIcon' },
      // The sidebar is the tree in `lib/admin-nav.ts`, two levels deep (Payload's own is one level and cannot nest).
      Nav: '@/components/admin/Nav#AdminNav',
      // Screens of our own that are not a collection or a global; each is a `view` link in `lib/admin-nav.ts` and checks its own access.
      views: {
        // Analytics > Content: the Chartbeat replacement (`components/admin/Analytics`, `lib/analytics-screen`; `ANALYTICS.md`, "The Analytics screens").
        // `exact`, so `/analytics/support` is its own view. The old Audience > Analytics address redirects here (`redirects.ts`).
        analytics: { Component: '@/components/admin/Analytics/ContentView#ContentView', path: '/analytics', exact: true, meta: { title: 'Content' } },
        // Analytics > Support: what leads to the donation form (`components/admin/Analytics/SupportView`, `lib/analytics-screen/support.ts`).
        analyticsSupport: { Component: '@/components/admin/Analytics/SupportView#SupportView', path: '/analytics/support', exact: true, meta: { title: 'Support' } },
      },
    },
    importMap: {
      baseDir: path.resolve(dirname),
    },
    // The browser tab: "<page> - WUWF.org admin", with the station's mark.
    meta: {
      titleSuffix: ' - WUWF.org admin',
      icons: [{ rel: 'icon', type: 'image/svg+xml', url: '/favicon.svg' }],
    },
    user: Users.slug,
    livePreview: {
      breakpoints: [
        {
          label: 'Mobile',
          name: 'mobile',
          width: 375,
          height: 667,
        },
        {
          label: 'Tablet',
          name: 'tablet',
          width: 768,
          height: 1024,
        },
        {
          label: 'Desktop',
          name: 'desktop',
          width: 1440,
          height: 900,
        },
      ],
    },
  },
  // This config helps us configure global or default features that the other editors can inherit
  editor: defaultLexical,
  db: postgresAdapter({
    pool: { connectionString: process.env.DATABASE_URL },
    // Dev pushes schema changes; production only runs committed migrations (src/migrations).
    migrationDir: path.resolve(dirname, 'migrations'),
    // pgvector, for story embeddings (`story_embeddings`, declared in src/db/storyEmbeddings.ts). `migrate` creates the extension if it
    // is missing; on Supabase it must be enabled on the project first (ROADMAP: Needs the owner).
    extensions: ['vector'],
    // `placement_counts`, the sponsor placements' daily totals (src/db/placementCounts.ts), is declared the same way, and so are the
    // Analytics screens' daily totals (src/db/analyticsDays.ts).
    afterSchemaInit: [storyEmbeddingsSchema, placementCountsSchema, analyticsDaysSchema],
    // Blocks fields (stories' featured media, form fields, page sections) are one jsonb column each, not a table per block type.
    // Database-wide. Switching it needs a migration that moves the data (migration blocks_to_json; PAGE-BLOCKS.md).
    blocksAsJSON: true,
  }),
  // Section blocks, defined once and listed by `blockReferences` on the pages field (src/blocks/sections/registry.ts).
  blocks: sectionBlockDefinitions,
  collections: [
    Pages,
    Posts,
    LiveUpdates,
    Events,
    EventCategories,
    SubmissionRateLimits,
    EventSubmissionImages,
    Media,
    Audio,
    Datasets,
    DatasetVersions,
    Visualizations,
    Video,
    Clips,
    Seasons,
    Teams,
    Games,
    GameUpdates,
    SportsSignups,
    Standings,
    ArchiveItems,
    Artists,
    Performances,
    Sections,
    NetworkSources,
    NetworkItems,
    CdsDeliveries,
    Categories,
    Contributors,
    Sites,
    PublishingIdentities,
    Fellowships,
    Series,
    Productions,
    Sponsors,
    PlacementItems,
    UnderwritingAgreements,
    Users,
    PortalSignIns,
    AudienceProfiles,
    Memberships,
    MemberFeeds,
  ],
  cors: [getServerSideURL()].filter(Boolean),
  globals: [Header, Footer, SiteSettings, ListenLive, SponsorshipSettings, GivingSettings, SharedText, SiteBanner],
  // `adminNavGroups` runs last so it also reaches the collections the other plugins add.
  plugins: [...plugins, storagePlugin, adminNavGroups],
  secret: process.env.PAYLOAD_SECRET,
  sharp,
  // Payload's default is 20 MiB per file and 50 MiB per request, which rejects (HTTP 413) a long station recording.
  // Raised so audio fits. On Vercel a server upload is capped at 4.5 MB regardless, so production uploads must go
  // straight from the browser to storage (the storage adapter's `clientUploads`) once that adapter is set up.
  upload: {
    limits: { fileSize: 150 * 1024 * 1024 },
    requestSizeLimit: 160 * 1024 * 1024,
  },
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  jobs: {
    access: {
      run: ({ req }: { req: PayloadRequest }): boolean => {
        // Allow logged in users to execute this endpoint (default)
        if (req.user) return true

        const secret = process.env.CRON_SECRET
        if (!secret) return false

        // If there is no logged in user, then check
        // for the Vercel Cron secret to be present as an
        // Authorization header:
        const authHeader = req.headers.get('authorization')
        return authHeader === `Bearer ${secret}`
      },
    },
    // Lets a task say that a newer job for the same thing replaces a waiting one (`cdsSync`: one waiting job per story, however many saves).
    enableConcurrencyControl: true,
    // The Analytics screens' nightly rollup (`lib/analytics-rollup`), queued by `app/api/analytics/rollup` on the Vercel cron; the NPR network
    // update of one story (`lib/network/outbound`), queued by the story's hooks and run by `app/api/jobs/run`.
    tasks: [analyticsRollupTask, cdsSyncTask],
  },
})
