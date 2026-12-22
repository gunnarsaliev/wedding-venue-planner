import { Forbidden, type Access, type CollectionBeforeValidateHook, type CollectionConfig, type Where } from 'payload'

import { appUser, getAllowedWeddingIds, isSuperAdmin } from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'
import { relId } from '../lib/relation'

/**
 * Comments on a task, shown in the task dialog at /dashboard/tasks.
 *
 * Scoped like the task: a comment's `wedding` is always copied from its task,
 * so people only ever see comments from their own weddings. Vendors see the
 * comments on tasks assigned to them, like the tasks themselves. Only the
 * author (or a super admin) may edit or delete a comment; reactions are
 * written by a server action that only touches the caller's own reaction.
 */

const read: Access = async ({ req }) => {
  const user = appUser(req.user)
  if (!user) return false
  if (isSuperAdmin(user)) return true
  const allowed = await getAllowedWeddingIds(req.payload, user, req)
  if (allowed.length === 0) return false
  const scope: Where = { wedding: { in: allowed } }
  return user.role === 'vendor' ? { and: [scope, { 'task.assignedTo': { in: [user.id] } }] } : scope
}

const authorOrSuperAdmin: Access = ({ req }) => {
  const user = appUser(req.user)
  if (!user) return false
  if (isSuperAdmin(user)) return true
  return { author: { equals: user.id } }
}

/**
 * On create: the task must be one the author can read (which also covers the
 * wedding check and vendors' assigned-only rule). The wedding comes from the
 * task and the author is the signed-in user, whatever the request says.
 */
const fromTask: CollectionBeforeValidateHook = async ({ data, operation, req, originalDoc }) => {
  if (!data) return data
  const user = appUser(req.user)
  if (operation === 'create') {
    const taskId = relId(data.task)
    if (taskId === null) return data // `required` reports it
    // Signed-in writes read the task as that user; system writes (no user) are trusted.
    const task = await req.payload
      .findByID({ collection: 'tasks', id: taskId, depth: 0, select: { wedding: true }, req, ...(user ? { user, overrideAccess: false } : {}) })
      .catch(() => null)
    if (!task) throw new Forbidden(req.t)
    data.wedding = relId(task.wedding)
    if (user) data.author = user.id
  } else if (originalDoc) {
    // A comment never moves to another task, wedding or author.
    data.task = relId(originalDoc.task)
    data.wedding = relId(originalDoc.wedding)
    data.author = relId(originalDoc.author)
  }
  return data
}

export const TaskComments: CollectionConfig = {
  slug: 'task-comments',
  labels: { singular: 'Task comment', plural: 'Task comments' },
  admin: {
    useAsTitle: 'body',
    defaultColumns: ['body', 'task', 'author', 'createdAt'],
    group: 'Planning',
  },
  access: {
    read,
    create: ({ req }) => Boolean(appUser(req.user)),
    update: authorOrSuperAdmin,
    delete: authorOrSuperAdmin,
  },
  hooks: {
    beforeValidate: [fromTask],
  },
  fields: [
    {
      ...weddingField(),
      admin: { position: 'sidebar', readOnly: true, description: 'Copied from the task.' },
    },
    { name: 'task', type: 'relationship', relationTo: 'tasks', required: true, index: true },
    {
      name: 'author',
      type: 'relationship',
      relationTo: 'users',
      required: true,
      defaultValue: ({ user }) => user?.id,
      admin: { readOnly: true },
    },
    { name: 'body', type: 'textarea', required: true, maxLength: 5000 },
    {
      name: 'reactions',
      type: 'array',
      admin: { readOnly: true },
      fields: [
        {
          type: 'row',
          fields: [
            { name: 'emoji', type: 'text', required: true },
            { name: 'user', type: 'relationship', relationTo: 'users', required: true },
          ],
        },
      ],
    },
  ],
}
