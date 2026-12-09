import { randomBytes } from 'node:crypto'

import type { CollectionBeforeValidateHook, CollectionConfig } from 'payload'

import {
  assignDefaultWedding,
  sameWeddingFilter,
  workspaceCollectionAccess,
} from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'
import { GUEST_SIDES, GUEST_TYPES, RSVP_STATUSES } from '../lib/constants'
import { slugify } from '../lib/slugify'

// Name + random suffix: readable, but not guessable from the guest's name alone
const guestSlug = (name: string) => `${slugify(name).slice(0, 60) || 'guest'}-${randomBytes(4).toString('hex').slice(0, 6)}`

const assignGuestSlug: CollectionBeforeValidateHook = async ({ data, req, originalDoc }) => {
  if (!data || data.slug || originalDoc?.slug) return data
  const name = data.fullName || originalDoc?.fullName || 'guest'
  let candidate = guestSlug(name)
  for (let attempt = 0; attempt < 5; attempt++) {
    const { totalDocs } = await req.payload.count({ collection: 'guests', where: { slug: { equals: candidate } }, overrideAccess: true, req })
    if (totalDocs === 0) break
    candidate = guestSlug(name)
  }
  data.slug = candidate
  return data
}

export const Guests: CollectionConfig = {
  slug: 'guests',
  admin: {
    useAsTitle: 'fullName',
    defaultColumns: ['fullName', 'side', 'rsvpStatus', 'guestType', 'tableNumber', 'wedding'],
    listSearchableFields: ['fullName', 'email', 'groupOrFamily'],
    group: 'Guests & Day-Of',
  },
  access: workspaceCollectionAccess({ denyVendors: true }),
  hooks: { beforeValidate: [assignDefaultWedding, assignGuestSlug] },
  fields: [
    weddingField(),
    { name: 'fullName', type: 'text', required: true },
    {
      name: 'slug',
      type: 'text',
      unique: true,
      index: true,
      admin: {
        position: 'sidebar',
        readOnly: true,
        description: 'Personal RSVP link: /rsvp/[wedding]/[slug]. Generated automatically.',
      },
    },
    {
      type: 'row',
      fields: [
        { name: 'email', type: 'email', admin: { width: '50%' } },
        { name: 'phone', type: 'text', admin: { width: '50%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'side', type: 'select', options: [...GUEST_SIDES], admin: { width: '33%' } },
        { name: 'groupOrFamily', type: 'text', admin: { width: '33%' } },
        { name: 'guestType', type: 'select', options: [...GUEST_TYPES], defaultValue: 'Adult', admin: { width: '33%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'rsvpStatus', type: 'select', options: [...RSVP_STATUSES], defaultValue: 'Pending', index: true, admin: { width: '50%' } },
        { name: 'tableNumber', type: 'text', admin: { width: '50%' } },
      ],
    },
    { name: 'dietaryRestrictions', type: 'text' },
    { name: 'needsAccommodation', type: 'checkbox' },
    {
      name: 'assignedHotel',
      type: 'relationship',
      relationTo: 'locations',
      filterOptions: sameWeddingFilter,
      admin: { condition: (data) => Boolean(data?.needsAccommodation) },
    },
    { name: 'songRequest', type: 'text' },
  ],
}
