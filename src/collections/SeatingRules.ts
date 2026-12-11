import type { CollectionConfig } from 'payload'

import { assignDefaultWedding, sameWeddingFilter, workspaceCollectionAccess } from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'

/** "Seat these two together" / "keep these two apart" constraints for the seating plan. */
export const SeatingRules: CollectionConfig = {
  slug: 'seating-rules',
  labels: { singular: { en: 'Seating rule', bg: 'Правило за сядане' }, plural: { en: 'Seating rules', bg: 'Правила за сядане' } },
  admin: { defaultColumns: ['guestA', 'type', 'guestB', 'wedding'], group: 'Guests & Day-Of' },
  access: workspaceCollectionAccess({ denyVendors: true }),
  hooks: {
    beforeValidate: [
      assignDefaultWedding,
      ({ data }) => {
        const a = typeof data?.guestA === 'object' ? data?.guestA?.id : data?.guestA
        const b = typeof data?.guestB === 'object' ? data?.guestB?.id : data?.guestB
        if (a && b && a === b) throw new Error('A rule needs two different guests')
        return data
      },
    ],
  },
  fields: [
    weddingField(),
    {
      type: 'row',
      fields: [
        { name: 'guestA', label: { en: 'Guest', bg: 'Гост' }, type: 'relationship', relationTo: 'guests', required: true, filterOptions: sameWeddingFilter, admin: { width: '40%' } },
        {
          name: 'type',
          label: { en: 'Rule', bg: 'Правило' },
          type: 'select',
          required: true,
          defaultValue: 'apart',
          options: [
            { value: 'together', label: { en: 'Sit together with', bg: 'Да седи с' } },
            { value: 'apart', label: { en: 'Keep apart from', bg: 'Да е отделно от' } },
          ],
          admin: { width: '20%' },
        },
        { name: 'guestB', label: { en: 'Guest', bg: 'Гост' }, type: 'relationship', relationTo: 'guests', required: true, filterOptions: sameWeddingFilter, admin: { width: '40%' } },
      ],
    },
  ],
}
