'use server'

/**
 * Server actions for the seating planner. Every write runs as the signed-in
 * user (`overrideAccess: false`), after checking they can access the wedding.
 */
import { getLocale, getTranslations } from 'next-intl/server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { canAccessWedding } from '@/access/workspaceAccess'
import type { ArrangeResult, ChildSeating } from '@/lib/seating/arrange'
import { MAX_SEATS, ROOM_H, ROOM_W, TABLE_SHAPES } from '@/lib/seating/constants'
import {
  applyAssignments,
  createTable,
  loadSeating,
  runAutoArrange,
  type PlannerGuest,
  type PlannerRule,
  type PlannerTable,
} from '@/lib/seating/service'
import { getCurrentUser, getPayloadClient } from '@/lib/session'

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string }

class ActionError extends Error {}

async function context(weddingId: number) {
  const t = await getTranslations('Actions')
  const user = await getCurrentUser()
  if (!user) throw new ActionError(t('signInAgain'))
  if (user.role === 'vendor') throw new ActionError(t('noPermission'))
  const payload = await getPayloadClient()
  if (!(await canAccessWedding(payload, user, weddingId))) throw new ActionError(t('noAccess'))
  return { payload, asUser: { user, overrideAccess: false as const } }
}

async function run<T extends object>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    const data = await fn()
    revalidatePath('/[locale]/dashboard/seating', 'page')
    revalidatePath('/[locale]/dashboard/guests', 'page')
    return { ok: true, ...data }
  } catch (error) {
    if (error instanceof ActionError) return { ok: false, error: error.message }
    console.error('[seating]', error)
    const t = await getTranslations('Seating')
    const message = error instanceof Error ? error.message : ''
    return { ok: false, error: /forbidden|not allowed/i.test(message) ? (await getTranslations('Actions'))('noPermission') : t('errors.generic') }
  }
}

const id = z.number().int().positive()

export async function createTableAction(input: { weddingId: number; shape: (typeof TABLE_SHAPES)[number] }): Promise<Result<{ table: PlannerTable }>> {
  const { weddingId, shape } = z.object({ weddingId: id, shape: z.enum(TABLE_SHAPES) }).parse(input)
  return run(async () => {
    const { payload, asUser } = await context(weddingId)
    const [{ tables }, locale] = await Promise.all([loadSeating(payload, weddingId, asUser), getLocale()])
    return { table: await createTable(payload, weddingId, asUser, { shape, locale, existing: tables }) }
  })
}

const tablePatch = z
  .object({
    name: z.string().trim().min(1).max(40),
    shape: z.enum(TABLE_SHAPES),
    seats: z.number().int().min(1).max(MAX_SEATS),
    x: z.number().min(0).max(ROOM_W),
    y: z.number().min(0).max(ROOM_H),
    rotation: z.number().min(0).max(359),
  })
  .partial()

export async function updateTableAction(input: { weddingId: number; id: number; patch: z.input<typeof tablePatch> }): Promise<Result> {
  const parsed = z.object({ weddingId: id, id, patch: tablePatch }).parse(input)
  return run(async () => {
    const { payload, asUser } = await context(parsed.weddingId)
    const patch = { ...parsed.patch }
    if (patch.x !== undefined) patch.x = Math.round(patch.x)
    if (patch.y !== undefined) patch.y = Math.round(patch.y)
    await payload.update({
      collection: 'seating-tables',
      where: { and: [{ id: { equals: parsed.id } }, { wedding: { equals: parsed.weddingId } }] },
      data: patch,
      depth: 0,
      ...asUser,
    })
    return {}
  })
}

export async function deleteTableAction(input: { weddingId: number; id: number }): Promise<Result> {
  const parsed = z.object({ weddingId: id, id }).parse(input)
  return run(async () => {
    const { payload, asUser } = await context(parsed.weddingId)
    const { guests } = await loadSeating(payload, parsed.weddingId, asUser)
    // Unseat first so each guest's table name is cleared too
    await applyAssignments(payload, parsed.weddingId, asUser, guests.filter((g) => g.tableId === parsed.id).map((g) => ({ guestId: g.id, tableId: null })))
    await payload.delete({
      collection: 'seating-tables',
      where: { and: [{ id: { equals: parsed.id } }, { wedding: { equals: parsed.weddingId } }] },
      ...asUser,
    })
    return {}
  })
}

export async function assignGuestsAction(input: { weddingId: number; changes: { guestId: number; tableId: number | null }[] }): Promise<Result> {
  const parsed = z
    .object({ weddingId: id, changes: z.array(z.object({ guestId: id, tableId: id.nullable() })).min(1).max(2000) })
    .parse(input)
  return run(async () => {
    const { payload, asUser } = await context(parsed.weddingId)
    await applyAssignments(payload, parsed.weddingId, asUser, parsed.changes)
    return {}
  })
}

export async function autoArrangeAction(input: {
  weddingId: number
  mode: 'fill' | 'all'
  children: ChildSeating
  addTablesIfNeeded: boolean
}): Promise<
  Result<
    { guests: PlannerGuest[]; tables: PlannerTable[]; unseated: number; splitParties: number; moved: number; tablesAdded: number } & Pick<
      ArrangeResult,
      'kidsTables' | 'kidsTableSkipped' | 'kidsWithFamily' | 'ungroupedChildren'
    >
  >
> {
  const parsed = z
    .object({ weddingId: id, mode: z.enum(['fill', 'all']), children: z.enum(['family', 'kidsTable']), addTablesIfNeeded: z.boolean() })
    .parse(input)
  return run(async () => {
    const { payload, asUser } = await context(parsed.weddingId)
    const res = await runAutoArrange(payload, parsed.weddingId, asUser, {
      mode: parsed.mode,
      children: parsed.children,
      addTablesIfNeeded: parsed.addTablesIfNeeded,
      locale: await getLocale(),
    })
    const fresh = await loadSeating(payload, parsed.weddingId, asUser)
    return {
      guests: fresh.guests,
      tables: fresh.tables,
      unseated: res.unseated.length,
      splitParties: res.splitParties.length,
      moved: res.changed,
      tablesAdded: res.tablesAdded.length,
      kidsTables: res.kidsTables,
      kidsTableSkipped: res.kidsTableSkipped,
      kidsWithFamily: res.kidsWithFamily,
      ungroupedChildren: res.ungroupedChildren,
    }
  })
}

export async function addRuleAction(input: { weddingId: number; a: number; b: number; type: 'together' | 'apart' }): Promise<Result<{ rule: PlannerRule }>> {
  const parsed = z
    .object({ weddingId: id, a: id, b: id, type: z.enum(['together', 'apart']) })
    .refine((v) => v.a !== v.b)
    .parse(input)
  return run(async () => {
    const { payload, asUser } = await context(parsed.weddingId)
    const doc = await payload.create({
      collection: 'seating-rules',
      data: { wedding: parsed.weddingId, guestA: parsed.a, guestB: parsed.b, type: parsed.type },
      depth: 0,
      ...asUser,
    })
    return { rule: { id: doc.id, a: parsed.a, b: parsed.b, type: parsed.type } }
  })
}

export async function deleteRuleAction(input: { weddingId: number; id: number }): Promise<Result> {
  const parsed = z.object({ weddingId: id, id }).parse(input)
  return run(async () => {
    const { payload, asUser } = await context(parsed.weddingId)
    await payload.delete({
      collection: 'seating-rules',
      where: { and: [{ id: { equals: parsed.id } }, { wedding: { equals: parsed.weddingId } }] },
      ...asUser,
    })
    return {}
  })
}
