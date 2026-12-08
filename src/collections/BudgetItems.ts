import type { CollectionConfig } from 'payload'

import {
  assignDefaultWedding,
  sameWeddingFilter,
  workspaceCollectionAccess,
} from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'
import {
  EXPENSE_CATEGORIES,
  FUNDING_SOURCES,
  FUNDING_STATUSES,
  PAYMENT_STATUSES,
} from '../lib/constants'

const isExpense = (data: Record<string, unknown> | undefined) => data?.entryType !== 'fund'
const isFund = (data: Record<string, unknown> | undefined) => data?.entryType === 'fund'

export function computeRemainingBalance(item: {
  estimatedCost?: number | null
  actualCost?: number | null
  paidAmount?: number | null
}): number {
  const base = (item.actualCost ?? 0) > 0 ? (item.actualCost as number) : (item.estimatedCost ?? 0)
  return base - (item.paidAmount ?? 0)
}

export const BudgetItems: CollectionConfig = {
  slug: 'budget-items',
  labels: { singular: 'Budget Item', plural: 'Budget Items' },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'entryType', 'category', 'fundingSource', 'estimatedCost', 'paidAmount', 'remainingBalance', 'wedding'],
    group: 'Planning',
  },
  access: workspaceCollectionAccess({ denyVendors: true }),
  hooks: {
    beforeValidate: [assignDefaultWedding],
    beforeChange: [
      ({ data, originalDoc }) => {
        const merged = { ...originalDoc, ...data }
        if (merged.entryType === 'fund') {
          data.remainingBalance = null
        } else {
          data.remainingBalance = computeRemainingBalance(merged)
        }
        return data
      },
    ],
  },
  fields: [
    weddingField(),
    { name: 'title', type: 'text', required: true },
    {
      type: 'row',
      fields: [
        {
          name: 'entryType',
          type: 'select',
          required: true,
          defaultValue: 'expense',
          options: [
            { label: 'Expense', value: 'expense' },
            { label: 'Fund / Contribution', value: 'fund' },
          ],
          admin: { width: '50%' },
        },
        {
          name: 'venue',
          type: 'relationship',
          relationTo: 'locations',
          filterOptions: sameWeddingFilter,
          admin: { width: '50%' },
        },
      ],
    },

    /* ---------- Expense ---------- */
    {
      type: 'collapsible',
      label: 'Expense details',
      admin: { condition: isExpense },
      fields: [
        { name: 'category', type: 'select', options: [...EXPENSE_CATEGORIES], index: true },
        {
          type: 'row',
          fields: [
            { name: 'estimatedCost', type: 'number', min: 0, admin: { width: '33%' } },
            { name: 'actualCost', type: 'number', min: 0, admin: { width: '33%' } },
            { name: 'paidAmount', type: 'number', min: 0, admin: { width: '33%' } },
          ],
        },
        {
          type: 'row',
          fields: [
            {
              name: 'remainingBalance',
              type: 'number',
              admin: {
                width: '33%',
                readOnly: true,
                description: '(Actual or estimated) − paid. Calculated automatically.',
              },
            },
            { name: 'paymentStatus', type: 'select', options: [...PAYMENT_STATUSES], defaultValue: 'Unpaid', admin: { width: '33%' } },
            { name: 'dueDate', type: 'date', admin: { width: '33%', date: { pickerAppearance: 'dayOnly' } } },
          ],
        },
        { name: 'receipt', type: 'upload', relationTo: 'media' },
      ],
    },

    /* ---------- Fund ---------- */
    {
      type: 'collapsible',
      label: 'Funding details',
      admin: { condition: isFund },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'fundingSource', type: 'select', options: [...FUNDING_SOURCES], admin: { width: '50%' } },
            { name: 'fundingStatus', type: 'select', options: [...FUNDING_STATUSES], defaultValue: 'Pledged', admin: { width: '50%' } },
          ],
        },
        {
          type: 'row',
          fields: [
            { name: 'pledgedAmount', type: 'number', min: 0, admin: { width: '50%' } },
            { name: 'receivedAmount', type: 'number', min: 0, admin: { width: '50%' } },
          ],
        },
      ],
    },
    { name: 'notes', type: 'textarea' },
  ],
}
