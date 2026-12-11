import { APIError, type CollectionBeforeValidateHook, type CollectionConfig } from 'payload'

import {
  appUser,
  assignDefaultWedding,
  isSuperAdmin,
  sameWeddingFilter,
  workspaceCollectionAccess,
} from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'
import { TASK_CATEGORIES, TASK_STATUSES, TASK_STATUS_LABELS, TIMELINE_PHASES } from '../lib/constants'
import { relId, relIds } from '../lib/relation'
import { newOutsiders } from '../lib/team/logic'

/**
 * Tasks can only be assigned to people on the same wedding. People already on
 * the task are left alone, so someone who has since left never blocks an edit.
 */
const assigneesOnWedding: CollectionBeforeValidateHook = async ({ data, originalDoc, req }) => {
  const user = appUser(req.user)
  if (!data?.assignedTo || !user || isSuperAdmin(user)) return data
  const weddingId = relId(data.wedding) ?? relId(originalDoc?.wedding)
  const moved = originalDoc && weddingId !== relId(originalDoc.wedding)
  const assigned = relIds(data.assignedTo)
  const previous = moved ? [] : relIds(originalDoc?.assignedTo)
  if (weddingId === null || assigned.every((id) => previous.includes(id))) return data

  const wedding = await req.payload.findByID({
    collection: 'weddings',
    id: weddingId,
    depth: 0,
    select: { owner: true, coupleUsers: true, teamUsers: true },
    overrideAccess: true,
    req,
  })
  if (newOutsiders(assigned, previous, wedding).length > 0) {
    throw new APIError('Tasks can only be assigned to people on this wedding.', 400, undefined, true)
  }
  return data
}

export const Tasks: CollectionConfig = {
  slug: 'tasks',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'category', 'timelinePhase', 'status', 'dueDate', 'wedding'],
    group: 'Planning',
  },
  access: workspaceCollectionAccess({ vendorAssignedOnly: true }),
  hooks: {
    beforeValidate: [assignDefaultWedding, assigneesOnWedding],
    beforeChange: [
      ({ data, originalDoc }) => {
        const status = data.status ?? originalDoc?.status
        if (status === 'done') {
          data.completedAt = data.completedAt || originalDoc?.completedAt || new Date().toISOString()
        } else if (data.status !== undefined) {
          data.completedAt = null
        }
        return data
      },
    ],
  },
  fields: [
    weddingField(),
    { name: 'title', type: 'text', required: true },
    { name: 'description', type: 'richText' },
    {
      type: 'row',
      fields: [
        { name: 'category', type: 'select', options: [...TASK_CATEGORIES], index: true, admin: { width: '50%' } },
        { name: 'timelinePhase', type: 'select', options: [...TIMELINE_PHASES], admin: { width: '50%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        {
          name: 'status',
          type: 'select',
          defaultValue: 'todo',
          index: true,
          options: TASK_STATUSES.map((value) => ({ value, label: TASK_STATUS_LABELS[value] })),
          admin: { width: '33%' },
        },
        { name: 'dueDate', type: 'date', admin: { width: '33%', date: { pickerAppearance: 'dayOnly' } } },
        { name: 'completedAt', type: 'date', admin: { width: '33%', readOnly: true } },
      ],
    },
    {
      name: 'subtasks',
      type: 'array',
      labels: { singular: 'Subtask', plural: 'Subtasks' },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'label', type: 'text', required: true, admin: { width: '80%' } },
            { name: 'done', type: 'checkbox', defaultValue: false, admin: { width: '20%' } },
          ],
        },
      ],
    },
    {
      name: 'assignedTo',
      type: 'relationship',
      relationTo: 'users',
      hasMany: true,
      access: { update: ({ req }) => appUser(req.user)?.role !== 'vendor' },
      admin: { position: 'sidebar' },
    },
    { name: 'venue', type: 'relationship', relationTo: 'locations', filterOptions: sameWeddingFilter, admin: { position: 'sidebar' } },
    { name: 'budgetItem', type: 'relationship', relationTo: 'budget-items', filterOptions: sameWeddingFilter, admin: { position: 'sidebar' } },
  ],
}
