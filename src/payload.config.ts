import { postgresAdapter } from '@payloadcms/db-postgres'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { mcpPlugin } from '@payloadcms/plugin-mcp'
import { s3Storage } from '@payloadcms/storage-s3'
import path from 'path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'url'
import sharp from 'sharp'

import { Users } from './collections/Users'
import { Media } from './collections/Media'
import { Locations } from './collections/Locations'
import { Weddings } from './collections/Weddings'
import { Tasks } from './collections/Tasks'
import { BudgetItems } from './collections/BudgetItems'
import { Guests } from './collections/Guests'
import { Vendors } from './collections/Vendors'
import { WeddingTimeline } from './collections/WeddingTimeline'
import { weddingTools } from './mcp/weddingTools'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

/**
 * Cloudflare R2 (S3-compatible) storage.
 * Enabled only when credentials, endpoint and bucket are all present;
 * otherwise uploads fall back to local disk at /public/media (see Media.ts).
 */
const s3Bucket = process.env.S3_BUCKET || ''
const s3Enabled = Boolean(
  s3Bucket &&
    process.env.AWS_ACCESS_KEY_ID &&
    process.env.AWS_SECRET_ACCESS_KEY &&
    process.env.AWS_ENDPOINT_URL_S3,
)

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
    },
  },
  collections: [Weddings, Tasks, BudgetItems, Locations, Vendors, Guests, WeddingTimeline, Users, Media],
  editor: lexicalEditor(),
  secret: process.env.PAYLOAD_SECRET || '',
  serverURL: process.env.NEXT_PUBLIC_SERVER_URL || '',
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  db: postgresAdapter({
    pool: {
      connectionString: process.env.DATABASE_URL || process.env.DATABASE_URI || '',
    },
    push: process.env.NODE_ENV !== 'production',
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
  sharp,
  plugins: [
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
        media: true,
      },
      bucket: s3Bucket,
      config: {
        endpoint: process.env.AWS_ENDPOINT_URL_S3,
        region: process.env.AWS_REGION || 'auto',
        credentials: {
          accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
          secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
        },
        // R2 expects path-style addressing
        forcePathStyle: true,
      },
    }),
  ],
})
