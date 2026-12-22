import 'server-only'

import type { Payload } from 'payload'

import { relId, relIds } from '@/lib/relation'
import type { Task, TaskComment, User } from '@/payload-types'

import { eventDay, groupReactions, toDay, type CommentItem, type ProgressComment, type ProgressTask, type TaskItem, type TaskPerson } from './logic'

const personName = (user: Pick<User, 'name' | 'email'>) => user.name?.trim() || user.email

export const toPerson = (user: unknown): TaskPerson | null =>
  user && typeof user === 'object' && 'id' in user ? { id: (user as User).id, name: personName(user as User) } : null

export function toTaskItem(task: Task, commentCount = 0): TaskItem {
  return {
    id: task.id,
    title: task.title,
    description: task.description ?? '',
    status: task.status ?? 'todo',
    priority: task.priority ?? 'medium',
    category: task.category ?? null,
    timelinePhase: task.timelinePhase ?? null,
    dueDate: toDay(task.dueDate),
    assignedTo: relIds(task.assignedTo),
    subtasks: (task.subtasks ?? []).map((s, i) => ({ id: s.id ?? `row-${i}`, label: s.label, done: Boolean(s.done) })),
    commentCount,
    addedOn: eventDay(task.createdAt),
    doneOn: task.status === 'done' ? eventDay(task.completedAt) : '',
  }
}

/** `names`: user id → display name (authors may not be readable as the viewer). */
export function toCommentItem(comment: TaskComment, names: Map<number, string>): CommentItem {
  const authorId = relId(comment.author)
  return {
    id: comment.id,
    body: comment.body,
    createdAt: comment.createdAt,
    author: authorId === null ? null : { id: authorId, name: names.get(authorId) ?? toPerson(comment.author)?.name ?? '' },
    reactions: groupReactions(
      (comment.reactions ?? []).flatMap((r) => {
        const user = relId(r.user)
        return user === null ? [] : [{ emoji: r.emoji, user }]
      }),
    ),
  }
}

/** Display names of the given users (only names: authors of comments the viewer can already read). */
export async function userNames(payload: Payload, ids: number[]): Promise<Map<number, string>> {
  if (ids.length === 0) return new Map()
  const { docs } = await payload.find({
    collection: 'users',
    where: { id: { in: [...new Set(ids)] } },
    depth: 0,
    limit: 500,
    pagination: false,
    select: { name: true, email: true },
    overrideAccess: true,
  })
  return new Map(docs.map((u) => [u.id, personName(u)]))
}

/**
 * One wedding's tasks as the user may see them (vendors: only theirs), with
 * comment counts. Reads run as the user, so access rules apply.
 */
export async function loadWeddingTasks(payload: Payload, user: User, weddingId: number): Promise<TaskItem[]> {
  const asUser = { user, overrideAccess: false as const, depth: 0, pagination: false as const }
  const where = { wedding: { equals: weddingId } }
  const [tasks, comments] = await Promise.all([
    payload.find({ collection: 'tasks', where, sort: 'dueDate', limit: 2000, ...asUser }),
    payload.find({ collection: 'task-comments', where, limit: 20000, select: { task: true }, ...asUser }).catch(() => ({ docs: [] })),
  ])
  const counts = new Map<number, number>()
  for (const c of comments.docs) {
    const id = relId(c.task)
    if (id !== null) counts.set(id, (counts.get(id) ?? 0) + 1)
  }
  return tasks.docs.map((t) => toTaskItem(t, counts.get(t.id) ?? 0))
}

/** Tasks and comment times for the progress page, read as the user (vendors: only theirs). */
export async function loadWeddingProgress(
  payload: Payload,
  user: User,
  weddingId: number,
): Promise<{ tasks: ProgressTask[]; comments: ProgressComment[] }> {
  const asUser = { user, overrideAccess: false as const, depth: 0, pagination: false as const }
  const where = { wedding: { equals: weddingId } }
  const [tasks, comments] = await Promise.all([
    payload.find({
      collection: 'tasks',
      where,
      sort: 'dueDate',
      limit: 2000,
      select: { title: true, status: true, priority: true, timelinePhase: true, dueDate: true, assignedTo: true, completedAt: true, createdAt: true },
      ...asUser,
    }),
    payload
      .find({ collection: 'task-comments', where, sort: '-createdAt', limit: 20000, select: { task: true, createdAt: true }, ...asUser })
      .catch(() => ({ docs: [] as Pick<TaskComment, 'task' | 'createdAt'>[] })),
  ])
  return {
    tasks: tasks.docs.map((task) => ({
      id: task.id,
      title: task.title,
      status: task.status ?? 'todo',
      priority: task.priority ?? 'medium',
      timelinePhase: task.timelinePhase ?? null,
      dueDate: toDay(task.dueDate),
      assignedTo: relIds(task.assignedTo),
      createdAt: task.createdAt ?? null,
      completedAt: task.completedAt ?? null,
    })),
    comments: comments.docs.flatMap((c) => {
      const task = relId(c.task)
      return task === null || !c.createdAt ? [] : [{ task, createdAt: c.createdAt }]
    }),
  }
}
