import { importExportPlugin } from '@payloadcms/plugin-import-export'
import {
  APIError,
  getDataLoader,
  isolateObjectProperty,
  type Access,
  type CollectionBeforeOperationHook,
  type CollectionConfig,
  type PayloadRequest,
} from 'payload'

import { appUser, authenticated, isSuperAdmin } from '../access/workspaceAccess'
import { EXPORT_COLLECTIONS } from './exportCollections'

/** Export and import records can hold guest details, so only their creator sees them. */
const ownRecords: Access = ({ req }) => {
  const user = appUser(req.user)
  if (!user) return false
  if (isSuperAdmin(user)) return true
  return { createdBy: { equals: user.id } }
}

/**
 * The plugin accepts any collection slug, whatever its `collections` option
 * says, so anything else (users, weddings, …) is refused here.
 */
const assertAllowed = (slug: unknown) => {
  if (slug && !(EXPORT_COLLECTIONS as readonly unknown[]).includes(slug)) {
    throw new APIError('Export and import are only available for guests and tasks.', 403, undefined, true)
  }
}

const allowedOnCreate: CollectionBeforeOperationHook = ({ args, operation }) => {
  if (operation === 'create') assertAllowed((args as { data?: { collectionSlug?: string } }).data?.collectionSlug)
  return args
}

/** The plugin's download and preview endpoints bypass the collection hooks. */
const guardEndpoints = (endpoints: CollectionConfig['endpoints']): CollectionConfig['endpoints'] =>
  endpoints &&
  endpoints.map((endpoint) => ({
    ...endpoint,
    handler: async (req: PayloadRequest) => {
      // The body can only be read once, so read it here and hand the plugin the
      // same text. Anything that isn't JSON is refused.
      const text = (await req.text?.()) ?? ''
      let body
      try {
        body = JSON.parse(text)
      } catch {
        throw new APIError('Expected a JSON request.', 400, undefined, true)
      }
      req.text = async () => text
      req.json = async () => JSON.parse(text)
      // The download endpoint nests the slug under `data`; the previews don't
      assertAllowed(body?.collectionSlug)
      assertAllowed(body?.data?.collectionSlug)
      return endpoint.handler(req)
    },
  }))

/**
 * Works around a transaction leak on Postgres: each imported row gets its own
 * transaction, but Payload's relationship loader stays bound to the upload
 * request and writes the row's transaction ID onto it, so the upload is never
 * committed and keeps the user's row locked. Binding the loader to an isolated
 * copy of the request keeps those writes away from it.
 */
const isolateDataLoader: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (operation === 'create') {
    req.payloadDataLoader = getDataLoader(isolateObjectProperty(req, 'transactionID'))
  }
  return args
}

/**
 * Locks a plugin collection to the record's creator and keeps files off disk and
 * out of the public media bucket: exports are downloaded directly, and imports
 * are processed from the upload held in memory.
 */
const secure = ({ collection }: { collection: CollectionConfig }): CollectionConfig => ({
  ...collection,
  access: { ...collection.access, create: authenticated, read: ownRecords, delete: ownRecords },
  endpoints: guardEndpoints(collection.endpoints),
  hooks: {
    ...collection.hooks,
    // Before the plugin's own hooks, which run the export itself
    beforeOperation: [allowedOnCreate, ...(collection.hooks?.beforeOperation ?? [])],
  },
  upload: {
    ...(typeof collection.upload === 'object' ? collection.upload : {}),
    disableLocalStorage: true,
  },
  fields: [
    ...collection.fields,
    {
      name: 'createdBy',
      type: 'relationship',
      relationTo: 'users',
      index: true,
      admin: { hidden: true },
      hooks: {
        // Always the signed-in user, whatever the request body says
        beforeChange: [({ req, operation, value }) => (operation === 'create' ? appUser(req.user)?.id : value)],
      },
    },
  ],
})

/**
 * CSV / JSON export and import in the admin list views. Records are read and
 * written as the signed-in user, so the usual wedding access rules apply.
 */
// No jobs runner is configured, so both run within the request
const options = {
  export: { disableJobsQueue: true, disableSave: true },
  import: { disableJobsQueue: true },
}

export const importExport = importExportPlugin({
  collections: EXPORT_COLLECTIONS.map((slug) => ({ slug, ...options })),
  overrideExportCollection: secure,
  overrideImportCollection: ({ collection }) => {
    const secured = secure({ collection })
    return {
      ...secured,
      hooks: { ...secured.hooks, beforeOperation: [...(secured.hooks?.beforeOperation ?? []), isolateDataLoader] },
    }
  },
})
