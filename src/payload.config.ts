import { postgresAdapter } from '@payloadcms/db-postgres'
import { resendAdapter } from '@payloadcms/email-resend'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { s3Storage } from '@payloadcms/storage-s3'
import { bg } from '@payloadcms/translations/languages/bg'
import { en } from '@payloadcms/translations/languages/en'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Locations } from './collections/Locations'
import { Weddings } from './collections/Weddings'
import { Tasks } from './collections/Tasks'
import { TaskComments } from './collections/TaskComments'
import { BudgetItems } from './collections/BudgetItems'
import { GiftReservations } from './collections/GiftReservations'
import { Gifts } from './collections/Gifts'
import { Guests } from './collections/Guests'
import { SeatingRules } from './collections/SeatingRules'
import { SeatingTables } from './collections/SeatingTables'
import { TeamInvites } from './collections/TeamInvites'
import { Vendors } from './collections/Vendors'
import { WeddingTimeline } from './collections/WeddingTimeline'
import { ContactMessages } from './collections/ContactMessages'
import { EveChats } from './collections/EveChats'
import { Faqs } from './collections/Faqs'
import { Pages } from './collections/Pages'
import { Posts } from './collections/Posts'
import { Categories } from './collections/Categories'
import { weddingTools } from './mcp/weddingTools'
import { importExport } from './plugins/importExport'
import { DEFAULT_LOCALE, LOCALE_LABELS, LOCALES } from './i18n/locales'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/**
 * Cloudflare R2 (S3-compatible) storage.
 * Enabled only when credentials, endpoint and bucket are all present;
 * otherwise uploads fall back to local disk at /public/media (see Media.ts).
 */
const env = (...names: string[]) => names.map((n) => process.env[n]).find((v) => v && v.trim()) || ''

// Accepts both the AWS-style names (Vercel) and R2_* names (local .env)
const storage = {
  bucket: env('S3_BUCKET', 'R2_BUCKET'),
  accessKeyId: env('AWS_ACCESS_KEY_ID', 'R2_ACCESS_KEY_ID'),
  secretAccessKey: env('AWS_SECRET_ACCESS_KEY', 'R2_SECRET_ACCESS_KEY'),
  endpoint: env('AWS_ENDPOINT_URL_S3', 'R2_ENDPOINT'),
  region: env('AWS_REGION', 'R2_REGION') || 'auto',
  /** Optional public bucket URL (r2.dev or custom domain); files are then served straight from R2 */
  publicUrl: env('R2_PUBLIC_URL', 'S3_PUBLIC_URL').replace(/\/+$/, ''),
}
const s3Enabled = Boolean(storage.bucket && storage.accessKeyId && storage.secretAccessKey && storage.endpoint)

/**
 * Resend email (admin password resets and anything sent via payload.sendEmail).
 * Enabled only when RESEND_API_KEY is set; otherwise Payload logs emails to the
 * console instead of sending them. The from address must be on a domain
 * verified in Resend (onboarding@resend.dev only delivers to your own account).
 */
const resendApiKey = env('RESEND_API_KEY')
const email = resendApiKey
  ? resendAdapter({
      apiKey: resendApiKey,
      defaultFromAddress: env('EMAIL_FROM_ADDRESS') || 'onboarding@resend.dev',
      defaultFromName: env('EMAIL_FROM_NAME') || 'Vows & Venues',
      // Optional: send every email to one inbox while testing
      ...(env('EMAIL_OVERRIDE_TO') ? { overrideRecipientAddress: env('EMAIL_OVERRIDE_TO') } : {}),
    })
  : undefined

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: {
      baseDir: path.resolve(dirname),
    },
    meta: {
      titleSuffix: ' — Vows & Venues',
    },
    components: {
      beforeLogin: ['@/components/admin/WeddingLoginHeader#WeddingLoginHeader'],
      beforeDashboard: ['@/components/admin/ExportAllButton#ExportAllButton'],
    },
  },
  collections: [Weddings, Tasks, TaskComments, BudgetItems, Locations, Vendors, Guests, SeatingTables, SeatingRules, Gifts, GiftReservations, WeddingTimeline, Posts, Categories, Pages, Faqs, ContactMessages, Users, TeamInvites, EveChats, Media],
  editor: lexicalEditor(),
  email,
  /** Content languages: fields marked `localized: true` store one value per locale */
  localization: {
    locales: LOCALES.map((code) => ({ code, label: LOCALE_LABELS[code] })),
    defaultLocale: DEFAULT_LOCALE,
    fallback: true, // a missing Bulgarian value falls back to English
  },
  /** Admin panel UI languages (each user can switch in their account settings) */
  i18n: {
    supportedLanguages: { en, bg },
    fallbackLanguage: DEFAULT_LOCALE,
  },
  secret: process.env.PAYLOAD_SECRET || '',
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || process.env.DATABASE_URI || '',
    },
    // Never auto-sync the schema by default: local dev shares the production database,
    // and a dev push skips the data-copy steps in migrations. Opt in with PAYLOAD_DB_PUSH=true
    // only against a throwaway database; otherwise change the schema with `payload migrate:create`.
    push: process.env.PAYLOAD_DB_PUSH === 'true',
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
  sharp,
  plugins: [
    importExport,
    /**
     * MCP server at /api/mcp.
     *  - Eve (in-app assistant) authenticates with the signed-in user's session and
     *    gets the curated, zod-typed wedding tools in src/mcp/weddingTools.ts.
     *  - External MCP clients (e.g. Claude Desktop) use an API key created in the
     *    admin; the key's settings choose which tools and collections they can use.
     * Either way, all reads/writes run as that user with collection access enforced.
     */
    mcpPlugin({
      collections: {
        guests: { enabled: { find: true, create: true, update: true }, description: 'Wedding guest list and RSVPs' },
        tasks: { enabled: { find: true, create: true, update: true }, description: 'Wedding checklist tasks' },
        'budget-items': { enabled: { find: true, create: true, update: true }, description: 'Expenses and funding contributions' },
        locations: { enabled: { find: true }, description: 'Wedding venues and their policies' },
        vendors: { enabled: { find: true }, description: 'Non-venue suppliers' },
        'wedding-timeline': { enabled: { find: true, create: true, update: true }, description: 'Day-of run-of-show' },
      },
      mcp: {
        tools: weddingTools,
        serverOptions: {
          serverInfo: { name: 'Vows & Venues', version: '1.0.0' },
          instructions:
            'Wedding planning workspace. Prefer the typed wedding tools (addGuests, addTask, logFunding, logExpense, …) over the generic collection tools.',
        },
      },
      overrideAuth: async (req, getDefaultMcpAccessSettings) => {
        // Session (cookie / JWT) users — this is how Eve connects
        if (!req.headers.get('authorization')?.startsWith('Bearer ')) {
          const { user } = await req.payload.auth({ headers: req.headers })
          if (user) {
            return {
              user,
              'payload-mcp-tool': Object.fromEntries(weddingTools.map((t) => [t.name, true])),
            }
          }
        }
        // Otherwise fall back to the plugin's API-key auth
        return getDefaultMcpAccessSettings()
      },
    }),
    s3Storage({
      enabled: s3Enabled,
      collections: {
        media: storage.publicUrl
          ? {
              // Media is publicly readable anyway, so serve it from R2/CDN directly
              disablePayloadAccessControl: true,
              generateFileURL: ({ filename, prefix }) =>
                `${storage.publicUrl}/${[prefix, filename].filter((p): p is string => Boolean(p)).map((p) => encodeURIComponent(p)).join('/')}`,
            }
          : true,
      },
      bucket: storage.bucket,
      config: {
        endpoint: storage.endpoint,
        region: storage.region,
        credentials: {
          accessKeyId: storage.accessKeyId,
          secretAccessKey: storage.secretAccessKey,
        },
        // R2 expects path-style addressing
        forcePathStyle: true,
      },
    }),
  ],
})
