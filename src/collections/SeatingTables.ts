import type { CollectionAfterChangeHook, CollectionConfig } from 'payload'

import { assignDefaultWedding, workspaceCollectionAccess } from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'
import { DEFAULT_SEATS, MAX_SEATS, ROOM_H, ROOM_W, TABLE_SHAPES } from '../lib/seating/constants'

/** Keep each seated guest's legacy `tableNumber` text in step with the table's name. */
const syncGuestTableNames: CollectionAfterChangeHook = async ({ doc, previousDoc, operation, req }) => {
  if (operation !== 'update' || doc.name === previousDoc?.name) return doc
  await req.payload.update({
    collection: 'guests',
    where: { seatingTable: { equals: doc.id } },
    data: { tableNumber: doc.name },
    overrideAccess: true,
    context: { seatingSync: true },
    req,
  })
  return doc
}

export const SeatingTables: CollectionConfig = {
  slug: 'seating-tables',
  labels: { singular: { en: 'Table', bg: 'Маса' }, plural: { en: 'Tables', bg: 'Маси' } },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'shape', 'seats', 'wedding'],
    group: 'Guests & Day-Of',
    description: { en: 'Tables on the seating plan. Arrange them visually at /dashboard/seating.', bg: 'Масите в плана за сядане. Подредете ги визуално на /dashboard/seating.' },
  },
  access: workspaceCollectionAccess({ denyVendors: true }),
  hooks: {
    beforeValidate: [assignDefaultWedding],
    afterChange: [syncGuestTableNames],
  },
  fields: [
    weddingField(),
    {
      type: 'row',
      fields: [
        { name: 'name', label: { en: 'Name', bg: 'Име' }, type: 'text', required: true, maxLength: 40, admin: { width: '40%' } },
        {
          name: 'shape',
          label: { en: 'Shape', bg: 'Форма' },
          type: 'select',
          required: true,
          defaultValue: 'round',
          options: TABLE_SHAPES.map((value) => ({
            value,
            label: { round: { en: 'Round', bg: 'Кръгла' }, long: { en: 'Long', bg: 'Дълга' }, square: { en: 'Square', bg: 'Квадратна' } }[value],
          })),
          admin: { width: '30%' },
        },
        {
          name: 'seats',
          label: { en: 'Seats', bg: 'Места' },
          type: 'number',
          required: true,
          min: 1,
          max: MAX_SEATS,
          defaultValue: DEFAULT_SEATS.round,
          admin: { width: '30%' },
        },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'x', type: 'number', min: 0, max: ROOM_W, defaultValue: ROOM_W / 2, admin: { width: '33%' } },
        { name: 'y', type: 'number', min: 0, max: ROOM_H, defaultValue: ROOM_H / 2, admin: { width: '33%' } },
        { name: 'rotation', label: { en: 'Rotation (°)', bg: 'Завъртане (°)' }, type: 'number', min: 0, max: 359, defaultValue: 0, admin: { width: '33%' } },
      ],
    },
  ],
}
