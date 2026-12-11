'use server'

/**
 * Server actions for the couple's gift list. Gift and wedding writes run as the
 * signed-in user (`overrideAccess: false`). Reservations are closed to everyone
 * but super admins, so those writes use overrideAccess after checking the user
 * can access the wedding the reservation belongs to.
 */
import { getTranslations } from 'next-intl/server'
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { canAccessWedding } from '@/access/workspaceAccess'
import { fetchLinkPreview, type LinkPreview } from '@/lib/gifts/linkPreview'
import { MAX_GIFT_QUANTITY } from '@/lib/gifts/logic'
import { loadCoupleGifts, type GiftView, type ReservationView } from '@/lib/gifts/service'
import { relId } from '@/lib/relation'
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
    revalidatePath('/[locale]/dashboard/gifts', 'page')
    revalidatePath('/[locale]/rsvp/[slug]/gifts', 'page')
    revalidatePath('/[locale]/rsvp/[slug]/[guest]/gifts', 'page')
    return { ok: true, ...data }
  } catch (error) {
    if (error instanceof ActionError) return { ok: false, error: error.message }
    console.error('[gifts]', error)
    const message = error instanceof Error ? error.message : ''
    if (/forbidden|not allowed/i.test(message)) return { ok: false, error: (await getTranslations('Actions'))('noPermission') }
    return { ok: false, error: (await getTranslations('Gifts'))('errors.generic') }
  }
}

const id = z.number().int().positive()
const optionalUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((v) => !v || /^https?:\/\/\S+$/i.test(v))
  .transform((v) => v || null)

const giftInput = z.object({
  kind: z.enum(['item', 'fund']),
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().max(600).transform((v) => v || null),
  url: optionalUrl,
  imageUrl: optionalUrl,
  price: z.number().min(0).max(10_000_000).nullable(),
  quantity: z.number().int().min(1).max(MAX_GIFT_QUANTITY),
  goal: z.number().min(0).max(100_000_000).nullable(),
  priority: z.enum(['mustHave', 'niceToHave']),
  hidden: z.boolean(),
})
export type GiftInput = z.input<typeof giftInput>

async function surpriseOf(payload: Awaited<ReturnType<typeof getPayloadClient>>, weddingId: number) {
  const w = await payload.findByID({ collection: 'weddings', id: weddingId, depth: 0, select: { giftList: true }, overrideAccess: true })
  return w.giftList?.surprise !== false
}

/** Fresh list after a change (reservation counts may have moved meanwhile). */
async function fresh(payload: Awaited<ReturnType<typeof getPayloadClient>>, weddingId: number) {
  return loadCoupleGifts(payload, weddingId, { surprise: await surpriseOf(payload, weddingId) })
}

export async function saveGiftAction(input: { weddingId: number; giftId?: number; gift: GiftInput }): Promise<Result<{ gifts: GiftView[]; reservations: ReservationView[] }>> {
  const weddingId = id.parse(input.weddingId)
  const giftId = input.giftId === undefined ? undefined : id.parse(input.giftId)
  const parsed = giftInput.safeParse(input.gift)
  if (!parsed.success) return { ok: false, error: (await getTranslations('Gifts'))('errors.invalid') }
  const gift = parsed.data
  const data = {
    ...gift,
    price: gift.kind === 'item' ? gift.price : null,
    quantity: gift.kind === 'item' ? gift.quantity : 1,
    goal: gift.kind === 'fund' ? gift.goal : null,
  }
  return run(async () => {
    const { payload, asUser } = await context(weddingId)
    if (giftId) {
      const existing = await payload.findByID({ collection: 'gifts', id: giftId, depth: 0, ...asUser })
      if (relId(existing.wedding) !== weddingId) throw new ActionError((await getTranslations('Actions'))('noAccess'))
      await payload.update({ collection: 'gifts', id: giftId, data, ...asUser })
    } else {
      const last = await payload.find({ collection: 'gifts', where: { wedding: { equals: weddingId } }, sort: '-order', limit: 1, depth: 0, select: { order: true }, ...asUser })
      await payload.create({ collection: 'gifts', data: { ...data, wedding: weddingId, order: (last.docs[0]?.order ?? 0) + 1 }, ...asUser })
    }
    return fresh(payload, weddingId)
  })
}

async function ownGift(payload: Awaited<ReturnType<typeof getPayloadClient>>, asUser: { user: NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>; overrideAccess: false }, weddingId: number, giftId: number) {
  const gift = await payload.findByID({ collection: 'gifts', id: giftId, depth: 0, ...asUser })
  if (relId(gift.wedding) !== weddingId) throw new ActionError((await getTranslations('Actions'))('noAccess'))
  return gift
}

export async function deleteGiftAction(input: { weddingId: number; giftId: number }): Promise<Result> {
  const weddingId = id.parse(input.weddingId)
  const giftId = id.parse(input.giftId)
  return run(async () => {
    const { payload, asUser } = await context(weddingId)
    await ownGift(payload, asUser, weddingId, giftId)
    await payload.delete({ collection: 'gifts', id: giftId, ...asUser })
    return {}
  })
}

export async function setGiftFlagAction(input: { weddingId: number; giftId: number; flag: 'received' | 'hidden'; value: boolean }): Promise<Result> {
  const weddingId = id.parse(input.weddingId)
  const giftId = id.parse(input.giftId)
  const flag = z.enum(['received', 'hidden']).parse(input.flag)
  const value = z.boolean().parse(input.value)
  return run(async () => {
    const { payload, asUser } = await context(weddingId)
    await ownGift(payload, asUser, weddingId, giftId)
    await payload.update({ collection: 'gifts', id: giftId, data: { [flag]: value }, ...asUser })
    return {}
  })
}

/** Saves the new order of the list (ids top to bottom). */
export async function reorderGiftsAction(input: { weddingId: number; ids: number[] }): Promise<Result> {
  const weddingId = id.parse(input.weddingId)
  const ids = z.array(id).max(1000).parse(input.ids)
  return run(async () => {
    const { payload, asUser } = await context(weddingId)
    const { docs } = await payload.find({ collection: 'gifts', where: { and: [{ wedding: { equals: weddingId } }, { id: { in: ids } }] }, depth: 0, pagination: false, limit: 1000, select: { order: true }, ...asUser })
    const current = new Map(docs.map((d) => [d.id, d.order ?? 0]))
    const changed = ids.map((giftId, order) => ({ giftId, order })).filter(({ giftId, order }) => current.has(giftId) && current.get(giftId) !== order)
    for (let i = 0; i < changed.length; i += 10) {
      await Promise.all(changed.slice(i, i + 10).map(({ giftId, order }) => payload.update({ collection: 'gifts', id: giftId, data: { order }, ...asUser })))
    }
    return {}
  })
}

const settingsInput = z.object({
  enabled: z.boolean(),
  surprise: z.boolean(),
  note: z.string().trim().max(1000),
  paymentDetails: z.string().trim().max(600),
})

export async function saveGiftSettingsAction(input: { weddingId: number; settings: z.input<typeof settingsInput> }): Promise<Result<{ gifts: GiftView[]; reservations: ReservationView[] }>> {
  const weddingId = id.parse(input.weddingId)
  const parsed = settingsInput.safeParse(input.settings)
  if (!parsed.success) return { ok: false, error: (await getTranslations('Gifts'))('errors.invalid') }
  return run(async () => {
    const { payload, asUser } = await context(weddingId)
    await payload.update({ collection: 'weddings', id: weddingId, data: { giftList: parsed.data }, ...asUser })
    // Names appear (or disappear) when surprise mode changes
    return loadCoupleGifts(payload, weddingId, { surprise: parsed.data.surprise })
  })
}

async function ownReservation(payload: Awaited<ReturnType<typeof getPayloadClient>>, weddingId: number, reservationId: number) {
  const doc = await payload.findByID({ collection: 'gift-reservations', id: reservationId, depth: 0, overrideAccess: true, disableErrors: true })
  if (!doc || relId(doc.wedding) !== weddingId) throw new ActionError((await getTranslations('Actions'))('noAccess'))
  return doc
}

export async function setThankedAction(input: { weddingId: number; reservationId: number; thanked: boolean }): Promise<Result> {
  const weddingId = id.parse(input.weddingId)
  const reservationId = id.parse(input.reservationId)
  const thanked = z.boolean().parse(input.thanked)
  return run(async () => {
    const { payload } = await context(weddingId)
    await ownReservation(payload, weddingId, reservationId)
    await payload.update({ collection: 'gift-reservations', id: reservationId, data: { thanked }, overrideAccess: true })
    return {}
  })
}

/** The couple frees up a reservation (e.g. a guest asked them to, or it was a mistake). */
export async function removeReservationAction(input: { weddingId: number; reservationId: number }): Promise<Result<{ gifts: GiftView[]; reservations: ReservationView[] }>> {
  const weddingId = id.parse(input.weddingId)
  const reservationId = id.parse(input.reservationId)
  return run(async () => {
    const { payload } = await context(weddingId)
    await ownReservation(payload, weddingId, reservationId)
    await payload.delete({ collection: 'gift-reservations', id: reservationId, overrideAccess: true })
    return fresh(payload, weddingId)
  })
}

export async function previewLinkAction(input: { weddingId: number; url: string }): Promise<Result<{ preview: LinkPreview }>> {
  const weddingId = id.parse(input.weddingId)
  const url = z.url({ protocol: /^https?$/ }).max(1000).safeParse(input.url.trim())
  if (!url.success) return { ok: false, error: (await getTranslations('Gifts'))('errors.badLink') }
  try {
    await context(weddingId)
    return { ok: true, preview: await fetchLinkPreview(url.data) }
  } catch (error) {
    if (error instanceof ActionError) return { ok: false, error: error.message }
    return { ok: false, error: (await getTranslations('Gifts'))('errors.previewFailed') }
  }
}
