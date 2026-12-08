import type { CollectionConfig } from 'payload'

import {
  assignDefaultWedding,
  sameWeddingFilter,
  workspaceCollectionAccess,
} from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'
import { VENDOR_CATEGORIES, VENDOR_STATUSES } from '../lib/constants'

export const Vendors: CollectionConfig = {
  slug: 'vendors',
  admin: {
    useAsTitle: 'businessName',
    defaultColumns: ['businessName', 'category', 'status', 'contactName', 'wedding'],
    group: 'Planning',
  },
  access: workspaceCollectionAccess(),
  hooks: { beforeValidate: [assignDefaultWedding] },
  fields: [
    weddingField(),
    { name: 'businessName', type: 'text', required: true },
    {
      type: 'row',
      fields: [
        { name: 'category', type: 'select', options: [...VENDOR_CATEGORIES], admin: { width: '50%' } },
        { name: 'status', type: 'select', options: [...VENDOR_STATUSES], defaultValue: 'Researching', admin: { width: '50%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'contactName', type: 'text', admin: { width: '33%' } },
        { name: 'email', type: 'email', admin: { width: '33%' } },
        { name: 'phone', type: 'text', admin: { width: '33%' } },
      ],
    },
    { name: 'requiresVendorMeal', type: 'checkbox', label: 'Requires a vendor meal?' },
    { name: 'contractFile', type: 'upload', relationTo: 'media' },
    {
      name: 'linkedBudgetItem',
      type: 'relationship',
      relationTo: 'budget-items',
      filterOptions: sameWeddingFilter,
    },
  ],
}
