import type { Access, CollectionConfig } from 'payload'

import { appUser, isSuperAdmin, weddingMembershipWhere } from '../access/workspaceAccess'
import { revalidateWeddingAfterChange, revalidateWeddingAfterDelete } from '../lib/cache/hooks'
import { CURRENCIES, PRIORITIES } from '../lib/constants'
import { relId } from '../lib/relation'
import { slugify } from '../lib/slugify'

const readWeddings: Access = ({ req }) => {
  const user = appUser(req.user)
  if (!user) return false
  if (isSuperAdmin(user)) return true
  return weddingMembershipWhere(user.id)
}

const updateWeddings: Access = ({ req }) => {
  const user = appUser(req.user)
  if (!user) return false
  if (isSuperAdmin(user)) return true
  if (user.role === 'vendor') return false
  return weddingMembershipWhere(user.id)
}

const createWeddings: Access = ({ req }) => {
  const user = appUser(req.user)
  return Boolean(user && ['super_admin', 'agency_planner', 'couple'].includes(user.role))
}

const deleteWeddings: Access = ({ req }) => {
  const user = appUser(req.user)
  if (!user) return false
  if (isSuperAdmin(user)) return true
  return { owner: { equals: user.id } }
}

export const Weddings: CollectionConfig = {
  slug: 'weddings',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'weddingDate', 'city', 'mode', 'owner'],
    group: 'Workspace',
  },
  access: {
    read: readWeddings,
    create: createWeddings,
    update: updateWeddings,
    delete: deleteWeddings,
  },
  hooks: {
    afterChange: [revalidateWeddingAfterChange],
    afterDelete: [revalidateWeddingAfterDelete],
    // Remove the workspace's child records first (their `wedding` link is required)
    beforeDelete: [
      async ({ id, req }) => {
        const children = ['tasks', 'budget-items', 'guests', 'vendors', 'wedding-timeline', 'locations'] as const
        for (const collection of children) {
          await req.payload.delete({
            collection,
            where: { wedding: { equals: id } },
            overrideAccess: true,
            req,
          })
        }
      },
    ],
    beforeValidate: [
      async ({ data, req, operation, originalDoc }) => {
        if (!data) return data
        // Owner defaults to the creating user
        const creator = appUser(req.user)
        if (operation === 'create' && !data.owner && creator) data.owner = creator.id

        // Auto-slug from the title, unique across all weddings
        if (!data.slug && (data.title || originalDoc?.title)) {
          const base = slugify(data.title || originalDoc?.title) || 'wedding'
          let candidate = base
          for (let attempt = 0; attempt < 8; attempt++) {
            const { totalDocs } = await req.payload.count({
              collection: 'weddings',
              where: {
                slug: { equals: candidate },
                ...(originalDoc?.id ? { id: { not_equals: originalDoc.id } } : {}),
              },
              overrideAccess: true,
              req,
            })
            if (totalDocs === 0) break
            candidate = `${base}-${Math.random().toString(36).slice(2, 6)}`
          }
          data.slug = candidate
        } else if (data.slug) {
          data.slug = slugify(data.slug)
        }
        return data
      },
    ],
  },
  fields: [
    {
      name: 'title',
      type: 'text',
      required: true,
      admin: { placeholder: "Elena & Stefan's Wedding" },
    },
    {
      name: 'slug',
      type: 'text',
      required: true,
      unique: true,
      index: true,
      // Generated from the title in beforeValidate when left empty
      validate: () => true as const,
      admin: {
        position: 'sidebar',
        description: 'Leave empty to generate from the title. Used for public /rsvp/[slug] and /submit-venue/[slug] links',
      },
    },
    {
      type: 'row',
      fields: [
        { name: 'weddingDate', type: 'date', admin: { width: '33%', date: { pickerAppearance: 'dayOnly' } } },
        { name: 'city', type: 'text', admin: { width: '33%' } },
        { name: 'estimatedGuests', type: 'number', min: 0, admin: { width: '33%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'mode',
          type: 'select',
          defaultValue: 'couple',
          options: [
            { label: 'Couple', value: 'couple' },
            { label: 'Agency', value: 'agency' },
          ],
          admin: { width: '33%' },
        },
        {
          name: 'currency',
          type: 'select',
          defaultValue: 'EUR',
          options: [...CURRENCIES],
          admin: { width: '33%' },
        },
        {
          name: 'agencyName',
          type: 'text',
          admin: { width: '33%', condition: (data) => data?.mode === 'agency' },
        },
      ],
    },
    {
      name: 'selectedPriorities',
      type: 'select',
      hasMany: true,
      options: PRIORITIES.map(({ value, label }) => ({ value, label })),
    },
    {
      name: 'owner',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      index: true,
      access: {
        // Only the current owner (or a super admin) can hand a wedding over
        update: ({ req, doc }) => isSuperAdmin(req.user) || relId(doc?.owner) === appUser(req.user)?.id,
      },
      admin: { position: 'sidebar' },
    },
    { name: 'coupleUsers', type: 'relationship', relationTo: 'users', hasMany: true, admin: { position: 'sidebar' } },
    { name: 'teamUsers', type: 'relationship', relationTo: 'users', hasMany: true, admin: { position: 'sidebar' } },
    {
      name: 'onboardingCompleted',
      type: 'checkbox',
      defaultValue: false,
      admin: { position: 'sidebar' },
    },
  ],
}
