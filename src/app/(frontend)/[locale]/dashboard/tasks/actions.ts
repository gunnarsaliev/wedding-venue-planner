'use server'

/**
 * Server Actions for the task manager at /dashboard/tasks.
 *
 * Every call names the wedding it works on and is checked against the
 * signed-in user's weddings first; every read and write then runs as that user
 * (`overrideAccess: false`) and is filtered by `wedding`, so a task or comment
 * from another wedding can never be touched, even with a guessed id.
 */
import { getTranslations } from 'next-intl/server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { canAccessWedding } from '@/access/workspaceAccess'
import { TASK_CATEGORIES, TASK_PRIORITIES, TASK_STATUSES, TIMELINE_PHASES, type TaskStatus } from '@/lib/constants'
import { relId } from '@/lib/relation'
import { getCurrentUser, getPayloadClient } from '@/lib/session'
import { fromDay, isReaction, statusAfterSubtasks, toggleReaction, type CommentItem } from '@/lib/tasks/logic'
import { toCommentItem, userNames } from '@/lib/tasks/service'

export type TaskActionResult<T = null> = { ok: true; data: T } | { ok: false; error: string }

type Translator = Awaited<ReturnType<typeof getTranslations<'Tasks'>>>

class ActionError extends Error {}

async function context(t: Translator, weddingId: number) {
  const user = await getCurrentUser()
  if (!user) throw new ActionError(t('errors.signedOut'))
  const payload = await getPayloadClient()
  if (!z.number().int().positive().safeParse(weddingId).success || !(await canAccessWedding(payload, user, weddingId))) {
    throw new ActionError(t('errors.noAccess'))
  }
  return { user, payload, asUser: { user, overrideAccess: false as const, depth: 0 } }
}

function failure(t: Translator, error: unknown, fallback: string): { ok: false; error: string } {
  if (error instanceof ActionError) return { ok: false, error: error.message }
  console.error(error)
  const message = error instanceof Error ? error.message : ''
  if (/assigned to people on this wedding/i.test(message)) return { ok: false, error: t('errors.outsider') }
  return { ok: false, error: /forbidden|not allowed/i.test(message) ? t('errors.noPermission') : fallback }
}

const refresh = () => {
  revalidatePath('/[locale]/dashboard', 'page')
  revalidatePath('/[locale]/dashboard/tasks', 'page')
  revalidatePath('/[locale]/dashboard/team', 'page')
}

const id = z.number().int().positive()
const day = z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)])

const fieldsSchema = z.object({
  title: z.string().trim().min(1).max(160),
  description: z.string().trim().max(5000),
  status: z.enum(TASK_STATUSES),
  priority: z.enum(TASK_PRIORITIES),
  category: z.enum(TASK_CATEGORIES).nullable(),
  timelinePhase: z.enum(TIMELINE_PHASES).nullable(),
  dueDate: day,
  assignedTo: z.array(id).max(50),
  subtasks: z
    .array(z.object({ id: z.string().max(64).optional(), label: z.string().trim().min(1).max(500), done: z.boolean() }))
    .max(100),
})

export type TaskPatch = Partial<z.input<typeof fieldsSchema>>

/** Patch → Payload data (dates as ISO, subtask ids kept so Payload updates rows in place). */
function toData(patch: z.output<ReturnType<typeof fieldsSchema.partial>>) {
  const { dueDate, subtasks, ...rest } = patch
  return {
    ...rest,
    ...(dueDate !== undefined && { dueDate: fromDay(dueDate) }),
    ...(subtasks && { subtasks: subtasks.map((s) => ({ ...(s.id && !s.id.startsWith('new-') ? { id: s.id } : {}), label: s.label, done: s.done })) }),
  }
}

async function findTask(ctx: Awaited<ReturnType<typeof context>>, weddingId: number, taskId: number) {
  const { docs } = await ctx.payload.find({
    collection: 'tasks',
    where: { and: [{ id: { equals: taskId } }, { wedding: { equals: weddingId } }] },
    limit: 1,
    pagination: false,
    ...ctx.asUser,
  })
  return docs[0] ?? null
}

/* ------------------------------------------------------------------ */
/* Tasks                                                               */
/* ------------------------------------------------------------------ */

export async function createTaskAction(weddingId: number, input: TaskPatch): Promise<TaskActionResult<{ id: number }>> {
  const t = await getTranslations('Tasks')
  const parsed = fieldsSchema.partial().required({ title: true }).safeParse(input)
  if (!parsed.success) return { ok: false, error: t('errors.title') }
  try {
    const ctx = await context(t, weddingId)
    if (ctx.user.role === 'vendor') throw new ActionError(t('errors.noPermission'))
    const doc = await ctx.payload.create({
      collection: 'tasks',
      data: { ...toData(parsed.data), title: parsed.data.title, wedding: weddingId },
      ...ctx.asUser,
    })
    refresh()
    return { ok: true, data: { id: doc.id } }
  } catch (error) {
    return failure(t, error, t('errors.create'))
  }
}

/**
 * Saves the changed fields of one task. A checklist change may move the task
 * along (see statusAfterSubtasks); the status it ends up with is returned.
 */
export async function updateTaskAction(
  weddingId: number,
  taskId: number,
  patch: TaskPatch,
): Promise<TaskActionResult<{ status: TaskStatus }>> {
  const t = await getTranslations('Tasks')
  const parsed = fieldsSchema.partial().safeParse(patch)
  if (!parsed.success || !id.safeParse(taskId).success) return { ok: false, error: t('errors.invalid') }
  try {
    const ctx = await context(t, weddingId)
    const task = await findTask(ctx, weddingId, taskId)
    if (!task) throw new ActionError(t('errors.notFound'))
    const data = toData(parsed.data)
    if (parsed.data.subtasks && parsed.data.status === undefined) {
      const next = statusAfterSubtasks(task.status ?? 'todo', parsed.data.subtasks)
      if (next) data.status = next
    }
    const doc = await ctx.payload.update({ collection: 'tasks', id: taskId, data, ...ctx.asUser })
    refresh()
    return { ok: true, data: { status: doc.status ?? 'todo' } }
  } catch (error) {
    return failure(t, error, t('errors.save'))
  }
}

export async function deleteTaskAction(weddingId: number, taskId: number): Promise<TaskActionResult> {
  const t = await getTranslations('Tasks')
  if (!id.safeParse(taskId).success) return { ok: false, error: t('errors.invalid') }
  try {
    const ctx = await context(t, weddingId)
    if (ctx.user.role === 'vendor') throw new ActionError(t('errors.noPermission'))
    const res = await ctx.payload.delete({
      collection: 'tasks',
      where: { and: [{ id: { equals: taskId } }, { wedding: { equals: weddingId } }] },
      ...ctx.asUser,
    })
    if (res.docs.length === 0) throw new ActionError(t('errors.notFound'))
    refresh()
    return { ok: true, data: null }
  } catch (error) {
    return failure(t, error, t('errors.delete'))
  }
}

/* ------------------------------------------------------------------ */
/* Comments                                                            */
/* ------------------------------------------------------------------ */

export async function listCommentsAction(weddingId: number, taskId: number): Promise<TaskActionResult<CommentItem[]>> {
  const t = await getTranslations('Tasks')
  if (!id.safeParse(taskId).success) return { ok: false, error: t('errors.invalid') }
  try {
    const ctx = await context(t, weddingId)
    const { docs } = await ctx.payload.find({
      collection: 'task-comments',
      where: { and: [{ task: { equals: taskId } }, { wedding: { equals: weddingId } }] },
      sort: 'createdAt',
      limit: 1000,
      pagination: false,
      ...ctx.asUser,
    })
    const names = await userNames(ctx.payload, docs.flatMap((c) => relId(c.author) ?? []))
    return { ok: true, data: docs.map((c) => toCommentItem(c, names)) }
  } catch (error) {
    return failure(t, error, t('comments.errors.load'))
  }
}

export async function addCommentAction(weddingId: number, taskId: number, body: string): Promise<TaskActionResult<CommentItem>> {
  const t = await getTranslations('Tasks')
  const parsed = z.object({ taskId: id, body: z.string().trim().min(1).max(5000) }).safeParse({ taskId, body })
  if (!parsed.success) return { ok: false, error: t('comments.errors.empty') }
  try {
    const ctx = await context(t, weddingId)
    // The task must be on this wedding and visible to the user.
    if (!(await findTask(ctx, weddingId, taskId))) throw new ActionError(t('errors.notFound'))
    const doc = await ctx.payload.create({
      collection: 'task-comments',
      data: { task: taskId, body: parsed.data.body, author: ctx.user.id, wedding: weddingId },
      ...ctx.asUser,
    })
    refresh()
    return { ok: true, data: toCommentItem(doc, new Map([[ctx.user.id, ctx.user.name || ctx.user.email]])) }
  } catch (error) {
    return failure(t, error, t('comments.errors.add'))
  }
}

export async function deleteCommentAction(weddingId: number, commentId: number): Promise<TaskActionResult> {
  const t = await getTranslations('Tasks')
  if (!id.safeParse(commentId).success) return { ok: false, error: t('errors.invalid') }
  try {
    const ctx = await context(t, weddingId)
    const res = await ctx.payload.delete({
      collection: 'task-comments',
      where: { and: [{ id: { equals: commentId } }, { wedding: { equals: weddingId } }] },
      ...ctx.asUser,
    })
    if (res.docs.length === 0) throw new ActionError(t('comments.errors.delete'))
    refresh()
    return { ok: true, data: null }
  } catch (error) {
    return failure(t, error, t('comments.errors.delete'))
  }
}

/**
 * Anyone who can read the comment may react. The comment is read as the user
 * (scope check); the write bypasses the author-only update rule but only ever
 * changes the caller's own reaction.
 */
export async function toggleReactionAction(weddingId: number, commentId: number, emoji: string): Promise<TaskActionResult<CommentItem>> {
  const t = await getTranslations('Tasks')
  if (!id.safeParse(commentId).success || !isReaction(emoji)) return { ok: false, error: t('errors.invalid') }
  try {
    const ctx = await context(t, weddingId)
    const { docs } = await ctx.payload.find({
      collection: 'task-comments',
      where: { and: [{ id: { equals: commentId } }, { wedding: { equals: weddingId } }] },
      limit: 1,
      pagination: false,
      ...ctx.asUser,
    })
    const comment = docs[0]
    if (!comment) throw new ActionError(t('comments.errors.react'))
    const current = (comment.reactions ?? []).flatMap((r) => {
      const user = relId(r.user)
      return user === null ? [] : [{ emoji: r.emoji, user }]
    })
    const updated = await ctx.payload.update({
      collection: 'task-comments',
      id: commentId,
      data: { reactions: toggleReaction(current, emoji, ctx.user.id) },
      depth: 0,
      overrideAccess: true,
    })
    const names = await userNames(ctx.payload, [relId(updated.author) ?? 0].filter(Boolean))
    return { ok: true, data: toCommentItem(updated, names) }
  } catch (error) {
    return failure(t, error, t('comments.errors.react'))
  }
}
