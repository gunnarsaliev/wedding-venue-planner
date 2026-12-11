import { randomBytes } from 'node:crypto'

import type { CollectionBeforeChangeHook, CollectionBeforeValidateHook, CollectionConfig } from 'payload'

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

/**
 * Seating table ↔ legacy `tableNumber` text, kept in step both ways:
 * - picking a table (planner, admin, Eve) writes its name into tableNumber
 * - typing a table name in tableNumber links the matching table, if there is one
 */
const syncSeatingTable: CollectionBeforeChangeHook = async ({ data, originalDoc, req, context }) => {
  if (context?.seatingSync) return data
  const tableId = (v: unknown) => (v && typeof v === 'object' ? (v as { id: number }).id : (v as number | null | undefined)) ?? null
  const weddingId = tableId(data.wedding ?? originalDoc?.wedding)

  if ('seatingTable' in data && tableId(data.seatingTable) !== tableId(originalDoc?.seatingTable)) {
    const id = tableId(data.seatingTable)
    if (!id) {
      data.tableNumber = null
      return data
    }
    const table = await req.payload.findByID({ collection: 'seating-tables', id, depth: 0, overrideAccess: true, req, disableErrors: true })
    if (!table || tableId(table.wedding) !== weddingId) throw new Error('That table belongs to another wedding')
    data.tableNumber = table.name
    return data
  }

  if ('tableNumber' in data && (data.tableNumber ?? '') !== (originalDoc?.tableNumber ?? '') && weddingId) {
    const name = String(data.tableNumber ?? '').trim()
    if (!name) {
      data.seatingTable = null
      return data
    }
    const { docs } = await req.payload.find({
      collection: 'seating-tables',
      where: { and: [{ wedding: { equals: weddingId } }, { name: { equals: name } }] },
      limit: 1,
      depth: 0,
      overrideAccess: true,
      req,
    })
    // A bare number also matches "Table 3" / "Маса 3"
    const match = docs[0] ?? (/^\d+$/.test(name)
      ? (await req.payload.find({
          collection: 'seating-tables',
          where: { and: [{ wedding: { equals: weddingId } }, { or: [{ name: { equals: `Table ${name}` } }, { name: { equals: `Маса ${name}` } }] }] },
          limit: 1,
          depth: 0,
          overrideAccess: true,
          req,
        })).docs[0]
      : undefined)
    data.seatingTable = match?.id ?? null
    if (match) data.tableNumber = match.name
  }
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
  hooks: { beforeValidate: [assignDefaultWedding, assignGuestSlug], beforeChange: [syncSeatingTable] },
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
        { name: 'tableNumber', type: 'text', admin: { width: '50%', description: 'Kept in sync with the seating plan.' } },
      ],
    },
    {
      name: 'seatingTable',
      label: { en: 'Seating table', bg: 'Маса' },
      type: 'relationship',
      relationTo: 'seating-tables',
      filterOptions: sameWeddingFilter,
      index: true,
      admin: { position: 'sidebar', description: { en: 'Set on the seating plan.', bg: 'Задава се в плана за сядане.' } },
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
