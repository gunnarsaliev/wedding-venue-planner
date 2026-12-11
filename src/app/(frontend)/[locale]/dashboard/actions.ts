'use server'

import { getTranslations } from 'next-intl/server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { canAccessWedding } from '@/access/workspaceAccess'
import {
  EXPENSE_CATEGORIES,
  FUNDING_SOURCES,
  FUNDING_STATUSES,
  PAYMENT_STATUSES,
  TASK_STATUSES,
} from '@/lib/constants'
import { relIds } from '@/lib/relation'
import { getCurrentUser, getPayloadClient } from '@/lib/session'

type Translator = Awaited<ReturnType<typeof getTranslations<'Actions'>>>

type ActionResult = { ok: true } | { ok: false; error: string }

async function requireUser() {
  const user = await getCurrentUser()
  if (!user) throw new Error('Not signed in')
  return user
}

/** Update a task's status. Access control is enforced as the signed-in user. */
export async function setTaskStatusAction(taskId: number, status: string): Promise<ActionResult> {
  const t = await getTranslations('Actions')
  const parsed = z.enum(TASK_STATUSES).safeParse(status)
  if (!parsed.success) return { ok: false, error: t('unknownStatus') }
  try {
    const user = await requireUser()
    const payload = await getPayloadClient()
    await payload.update({
      collection: 'tasks',
      id: taskId,
      data: { status: parsed.data },
      user,
      overrideAccess: false,
    })
    revalidatePath('/[locale]/dashboard', 'page')
    return { ok: true }
  } catch (error) {
    console.error(error)
    return { ok: false, error: t('taskFailed') }
  }
}

export async function toggleSubtaskAction(
  taskId: number,
  subtaskId: string,
  done: boolean,
): Promise<ActionResult> {
  const t = await getTranslations('Actions')
  try {
    const user = await requireUser()
    const payload = await getPayloadClient()
    const task = await payload.findByID({
      collection: 'tasks',
      id: taskId,
      depth: 0,
      user,
      overrideAccess: false,
    })
    const subtasks = (task.subtasks ?? []).map((s) => (s.id === subtaskId ? { ...s, done } : s))
    const allDone = subtasks.length > 0 && subtasks.every((s) => s.done)
    await payload.update({
      collection: 'tasks',
      id: taskId,
      data: {
        subtasks,
        // Nudge status along with the checklist
        ...(allDone && task.status !== 'done' ? { status: 'done' as const } : {}),
        ...(!allDone && task.status === 'done' ? { status: 'in_progress' as const } : {}),
        ...(!allDone && task.status === 'todo' && done ? { status: 'in_progress' as const } : {}),
      },
      user,
      overrideAccess: false,
    })
    revalidatePath('/[locale]/dashboard', 'page')
    return { ok: true }
  } catch (error) {
    console.error(error)
    return { ok: false, error: t('subtaskFailed') }
  }
}

/** Put someone on a task, or take them off it. The Tasks collection rejects people from outside the wedding. */
export async function setTaskAssigneeAction(taskId: number, userId: number, assigned: boolean): Promise<ActionResult> {
  const t = await getTranslations('Actions')
  const parsed = z.tuple([z.number().int().positive(), z.number().int().positive(), z.boolean()]).safeParse([taskId, userId, assigned])
  if (!parsed.success) return { ok: false, error: t('assignFailed') }
  try {
    const user = await requireUser()
    if (user.role === 'vendor') return { ok: false, error: t('noPermission') }
    const payload = await getPayloadClient()
    const asUser = { user, overrideAccess: false as const, depth: 0 }
    const task = await payload.findByID({ collection: 'tasks', id: taskId, ...asUser })
    const others = relIds(task.assignedTo).filter((id) => id !== userId)
    await payload.update({
      collection: 'tasks',
      id: taskId,
      data: { assignedTo: assigned ? [...others, userId] : others },
      ...asUser,
    })
    revalidatePath('/[locale]/dashboard', 'page')
    revalidatePath('/[locale]/dashboard/team', 'page')
    return { ok: true }
  } catch (error) {
    console.error(error)
    return { ok: false, error: t('assignFailed') }
  }
}

const amount = (t: Translator) =>
  z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v.replace(/[,\s]/g, '')) : undefined))
    .pipe(
      z
        .number({ error: t('enterNumber') })
        .min(0, t('nonNegative'))
        .max(100_000_000)
        .optional(),
    )

const entrySchema = (t: Translator) =>
  z.discriminatedUnion('entryType', [
    z.object({
      entryType: z.literal('expense'),
      weddingId: z.coerce.number(),
      id: z.coerce.number().int().optional(),
      title: z.string().trim().min(1, t('shortTitle')).max(160),
      category: z.enum(EXPENSE_CATEGORIES, { error: t('chooseCategory') }),
      estimatedCost: amount(t),
      actualCost: amount(t),
      paidAmount: amount(t),
      paymentStatus: z.enum(PAYMENT_STATUSES).default('Unpaid'),
      dueDate: z.string().optional(),
      notes: z.string().trim().max(2000).optional(),
    }),
    z.object({
      entryType: z.literal('fund'),
      weddingId: z.coerce.number(),
      id: z.coerce.number().int().optional(),
      title: z.string().trim().max(160).optional(),
      fundingSource: z.enum(FUNDING_SOURCES, { error: t('chooseContributor') }),
      fundingStatus: z.enum(FUNDING_STATUSES).default('Pledged'),
      pledgedAmount: amount(t),
      receivedAmount: amount(t),
      notes: z.string().trim().max(2000).optional(),
    }),
  ])

/** Details for the funding celebration: how much new money was recorded and from whom. */
export type Celebration = { amount: number; source: string; received: boolean }

export type LogEntryState =
  | { status: 'idle' }
  | { status: 'success'; message: string; celebrate?: Celebration }
  | { status: 'error'; message: string; fieldErrors?: Partial<Record<string, string[]>> }

/** Create or (with `id`) update an expense or funding entry. */
export async function logBudgetEntryAction(
  _prev: LogEntryState,
  formData: FormData,
): Promise<LogEntryState> {
  const t = await getTranslations('Actions')
  const raw = Object.fromEntries(
    [...formData.entries()].filter(
      ([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION') && v !== '',
    ),
  )
  const parsed = entrySchema(t).safeParse(raw)
  if (!parsed.success) {
    return {
      status: 'error',
      message: t('checkFields'),
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    }
  }
  try {
    const user = await requireUser()
    const payload = await getPayloadClient()
    const { weddingId, id, ...entry } = parsed.data
    if (!(await canAccessWedding(payload, user, weddingId))) {
      return { status: 'error', message: t('noAccess') }
    }
    const asUser = { user, overrideAccess: false as const }

    // Blank optional fields clear the stored value when editing
    const data =
      entry.entryType === 'fund'
        ? {
            pledgedAmount: null,
            receivedAmount: null,
            notes: null,
            ...entry,
            title: entry.title || t('contribution', { source: entry.fundingSource }),
          }
        : {
            estimatedCost: null,
            actualCost: null,
            paidAmount: null,
            notes: null,
            ...entry,
            dueDate: entry.dueDate ? new Date(entry.dueDate).toISOString() : null,
          }

    let previous: { pledgedAmount?: number | null; receivedAmount?: number | null } | null = null
    if (id) {
      const existing = await payload.findByID({
        collection: 'budget-items',
        id,
        depth: 0,
        ...asUser,
      })
      const existingWedding =
        typeof existing.wedding === 'object' ? existing.wedding.id : existing.wedding
      if (existingWedding !== weddingId) return { status: 'error', message: t('entryOtherWedding') }
      previous = existing
      await payload.update({ collection: 'budget-items', id, data, ...asUser })
    } else {
      await payload.create({
        collection: 'budget-items',
        data: { ...data, wedding: weddingId },
        ...asUser,
      })
    }
    revalidatePath('/[locale]/dashboard', 'page')

    if (entry.entryType === 'fund') {
      // Celebrate new money: more received, or (if nothing received yet) more pledged
      const gainReceived = (entry.receivedAmount ?? 0) - (previous?.receivedAmount ?? 0)
      const gainPledged = (entry.pledgedAmount ?? 0) - (previous?.pledgedAmount ?? 0)
      const celebrate =
        gainReceived > 0
          ? { amount: gainReceived, source: entry.fundingSource, received: true }
          : gainPledged > 0
            ? { amount: gainPledged, source: entry.fundingSource, received: false }
            : undefined
      return {
        status: 'success',
        message: id ? t('fundingUpdated') : t('fundingRecorded'),
        celebrate,
      }
    }
    return { status: 'success', message: id ? t('expenseUpdated') : t('expenseRecorded') }
  } catch (error) {
    console.error(error)
    return { status: 'error', message: t('entrySaveFailed') }
  }
}

export async function deleteBudgetEntryAction(
  weddingId: number,
  id: number,
): Promise<ActionResult> {
  const t = await getTranslations('Actions')
  try {
    const user = await requireUser()
    const payload = await getPayloadClient()
    if (!(await canAccessWedding(payload, user, weddingId)))
      return { ok: false, error: t('noAccess') }
    const res = await payload.delete({
      collection: 'budget-items',
      where: { and: [{ id: { equals: id } }, { wedding: { equals: weddingId } }] },
      user,
      overrideAccess: false,
    })
    if (res.docs.length === 0) return { ok: false, error: t('entryNotFound') }
    revalidatePath('/[locale]/dashboard', 'page')
    return { ok: true }
  } catch (error) {
    console.error(error)
    return { ok: false, error: t('entryDeleteFailed') }
  }
}

/**
 * One-tap settle: an expense becomes "Paid in Full" (paid = actual, or estimate),
 * a contribution becomes "Received in Account" (received = pledged).
 */
export async function settleBudgetEntryAction(
  weddingId: number,
  id: number,
): Promise<{ ok: true; celebrate?: Celebration } | { ok: false; error: string }> {
  const t = await getTranslations('Actions')
  try {
    const user = await requireUser()
    const payload = await getPayloadClient()
    if (!(await canAccessWedding(payload, user, weddingId)))
      return { ok: false, error: t('noAccess') }
    const asUser = { user, overrideAccess: false as const }
    const item = await payload.findByID({ collection: 'budget-items', id, depth: 0, ...asUser })
    const itemWedding = typeof item.wedding === 'object' ? item.wedding.id : item.wedding
    if (itemWedding !== weddingId) return { ok: false, error: t('entryNotFound') }

    if (item.entryType === 'fund') {
      const pledged = item.pledgedAmount ?? 0
      const received = item.receivedAmount ?? 0
      if (pledged <= received) return { ok: false, error: t('nothingToReceive') }
      await payload.update({
        collection: 'budget-items',
        id,
        data: { receivedAmount: pledged, fundingStatus: 'Received in Account' },
        ...asUser,
      })
      revalidatePath('/[locale]/dashboard', 'page')
      return {
        ok: true,
        celebrate: {
          amount: pledged - received,
          source: item.fundingSource ?? item.title,
          received: true,
        },
      }
    }

    const committed = (item.actualCost ?? 0) > 0 ? item.actualCost! : (item.estimatedCost ?? 0)
    if (committed <= 0) return { ok: false, error: t('addCostFirst') }
    await payload.update({
      collection: 'budget-items',
      id,
      data: { paidAmount: committed, paymentStatus: 'Paid in Full' },
      ...asUser,
    })
    revalidatePath('/[locale]/dashboard', 'page')
    return { ok: true }
  } catch (error) {
    console.error(error)
    return { ok: false, error: t('entryUpdateFailed') }
  }
}
