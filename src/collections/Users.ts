import { APIError, type Access, type CollectionConfig, type FieldHook } from 'payload'

import { appUser, getWorkspaceMembership, isSuperAdmin } from '../access/workspaceAccess'
import { USER_ROLES } from '../lib/constants'

const ROLE_LABELS: Record<(typeof USER_ROLES)[number], string> = {
  super_admin: 'Super Admin',
  agency_planner: 'Agency Planner',
  couple: 'Couple',
  coordinator: 'Coordinator',
  vendor: 'Vendor',
}

/** Users can see themselves and everyone who shares one of their weddings. */
const readUsers: Access = async ({ req }) => {
  const { payload } = req
  const user = appUser(req.user)
  if (!user) return false
  if (isSuperAdmin(user)) return true
  const { memberIds } = await getWorkspaceMembership(payload, user, req)
  return { id: { in: memberIds } }
}

/** Couples and agencies may add partners, coordinators and vendors. */
const createUsers: Access = ({ req }) => {
  const user = appUser(req.user)
  return Boolean(user && ['super_admin', 'agency_planner', 'couple'].includes(user.role))
}

const selfOrSuperAdmin: Access = ({ req }) => {
  const user = appUser(req.user)
  if (!user) return false
  if (isSuperAdmin(user)) return true
  return { id: { equals: user.id } }
}

/** Only a super admin can grant super admin; nobody else can promote themselves. */
const guardRole: FieldHook = ({ value, originalDoc, req, operation }) => {
  if (!req.user) return value // trusted server-side writes (registration, seeding)
  const actor = appUser(req.user)
  if (!actor) throw new APIError('Not allowed.', 403, undefined, true)
  if (isSuperAdmin(actor)) return value
  if (value === 'super_admin') {
    throw new APIError('Only a super admin can assign the super admin role.', 403, undefined, true)
  }
  if (operation === 'update' && originalDoc?.id === actor.id && value !== originalDoc.role) {
    throw new APIError('You cannot change your own role.', 403, undefined, true)
  }
  return value
}

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role', 'agencyName'],
    group: 'Workspace',
  },
  auth: {
    // Stay signed in for 30 days (seconds). Payload's default is 2 hours.
    tokenExpiration: 60 * 60 * 24 * 30,
  },
  access: {
    read: readUsers,
    create: createUsers,
    update: selfOrSuperAdmin,
    delete: selfOrSuperAdmin,
  },
  hooks: {
    beforeChange: [
      // The very first account created through the admin panel ("Create first user")
      // becomes the platform super admin. Public sign-ups use the Local API and never do.
      async ({ data, operation, req }) => {
        if (operation !== 'create' || req.payloadAPI === 'local') return data
        const { totalDocs } = await req.payload.count({ collection: 'users', overrideAccess: true, req })
        if (totalDocs === 0) data.role = 'super_admin'
        return data
      },
    ],
  },
  fields: [
    // Email is added by default
    { name: 'name', type: 'text', required: true },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'couple',
      saveToJWT: true,
      options: USER_ROLES.map((value) => ({ value, label: ROLE_LABELS[value] })),
      hooks: { beforeChange: [guardRole] },
      admin: { position: 'sidebar' },
    },
    {
      name: 'agencyName',
      type: 'text',
      admin: {
        description: 'For agency planners',
        condition: (data) => data?.role === 'agency_planner',
      },
    },
    { name: 'phone', type: 'text' },
  ],
}
