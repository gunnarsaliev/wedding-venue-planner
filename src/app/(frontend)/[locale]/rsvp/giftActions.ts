'use server'

import { randomBytes, timingSafeEqual } from 'node:crypto'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getPublicWedding } from '@/lib/cache/publicData'
import { giftProgress, MAX_PLEDGE, reservationProblem } from '@/lib/gifts/logic'
import { relId } from '@/lib/relation'
import { getPayloadClient } from '@/lib/session'

export type GiftErrorKey = 'closed' | 'unavailable' | 'tooMany' | 'badAmount' | 'justTaken' | 'busy' | 'invalid' | 'notYours' | 'generic'

export type ReserveResult =
  | { ok: true; reservation: { id: number; token: string; giftId: number; quantity: number; amount: number | null }; paymentDetails: string | null }
  | { ok: false; error: GiftErrorKey }

const reserveSchema = z.object({
  slug: z.string().min(1).max(200),
  giftId: z.number().int().positive(),
  guestSlug: z.string().max(200).optional(),
  name: z.string().trim().min(1).max(120),
  email: z.email().max(254).optional().or(z.literal('').transform(() => undefined)),
  quantity: z.number().int().min(1).max(100).optional(),
  amount: z.number().positive().max(MAX_PLEDGE).optional(),
  message: z.string().trim().max(500).optional(),
  website: z.string().max(200).optional(), // honeypot
})

/** Recent reservations allowed per wedding before we slow things down (bots, double clicks). */
const BURST_LIMIT = 40
const BURST_WINDOW_MS = 10 * 60 * 1000

async function openWedding(slug: string) {
  const wedding = await getPublicWedding(slug)
  return wedding?.giftList?.enabled ? wedding : null
}

const refresh = (slug: string) => {
  revalidatePath('/[locale]/rsvp/[slug]/gifts', 'page')
  revalidatePath('/[locale]/rsvp/[slug]/[guest]/gifts', 'page')
  revalidatePath('/[locale]/dashboard/gifts', 'page')
  void slug
}

/** A guest reserves a gift or pledges to a fund. */
export async function reserveGiftAction(input: z.input<typeof reserveSchema>): Promise<ReserveResult> {
  const parsed = reserveSchema.safeParse(input)
  if (!parsed.success) return { ok: false, error: 'invalid' }
  const data = parsed.data
  // Bots fill the hidden field: store nothing
  if (data.website) return { ok: false, error: 'generic' }

  try {
    const wedding = await openWedding(data.slug)
    if (!wedding) return { ok: false, error: 'closed' }
    const payload = await getPayloadClient()

    const gift = await payload.findByID({ collection: 'gifts', id: data.giftId, depth: 0, overrideAccess: true, disableErrors: true })
    if (!gift || relId(gift.wedding) !== wedding.id) return { ok: false, error: 'unavailable' }

    const recent = await payload.count({
      collection: 'gift-reservations',
      where: { and: [{ wedding: { equals: wedding.id } }, { createdAt: { greater_than: new Date(Date.now() - BURST_WINDOW_MS).toISOString() } }] },
      overrideAccess: true,
    })
    if (recent.totalDocs >= BURST_LIMIT) return { ok: false, error: 'busy' }

    const existing = await payload.find({ collection: 'gift-reservations', where: { gift: { equals: gift.id } }, depth: 0, pagination: false, limit: 10000, overrideAccess: true })
    const request = gift.kind === 'fund' ? { amount: data.amount } : { quantity: data.quantity ?? 1 }
    const problem = reservationProblem(gift, existing.docs, request)
    if (problem) return { ok: false, error: problem }

    let guestId: number | undefined
    if (data.guestSlug) {
      const { docs } = await payload.find({
        collection: 'guests',
        where: { and: [{ wedding: { equals: wedding.id } }, { slug: { equals: data.guestSlug } }] },
        limit: 1,
        depth: 0,
        select: { fullName: true },
        overrideAccess: true,
      })
      guestId = docs[0]?.id
    }

    const token = randomBytes(24).toString('hex')
    const doc = await payload.create({
      collection: 'gift-reservations',
      data: {
        wedding: wedding.id,
        gift: gift.id,
        guest: guestId,
        name: data.name,
        email: data.email,
        message: data.message || undefined,
        quantity: gift.kind === 'fund' ? 1 : (data.quantity ?? 1),
        amount: gift.kind === 'fund' ? data.amount : undefined,
        status: 'reserved',
        token,
      },
      overrideAccess: true,
    })

    // Two guests may have taken the last one at the same moment: the later one gives way
    if (gift.kind === 'item') {
      const after = await payload.find({ collection: 'gift-reservations', where: { gift: { equals: gift.id } }, sort: 'createdAt', depth: 0, pagination: false, limit: 10000, overrideAccess: true })
      if (giftProgress(gift, after.docs).taken > Math.max(1, gift.quantity ?? 1)) {
        await payload.delete({ collection: 'gift-reservations', id: doc.id, overrideAccess: true })
        return { ok: false, error: 'justTaken' }
      }
    }

    refresh(data.slug)
    return {
      ok: true,
      reservation: { id: doc.id, token, giftId: gift.id, quantity: doc.quantity ?? 1, amount: doc.amount ?? null },
      paymentDetails: gift.kind === 'fund' ? (wedding.giftList?.paymentDetails ?? null) : null,
    }
  } catch (error) {
    console.error('[gifts] reserve failed', error)
    return { ok: false, error: 'generic' }
  }
}

const ownSchema = z.object({ slug: z.string().min(1).max(200), id: z.number().int().positive(), token: z.string().regex(/^[0-9a-f]{48}$/) })

/** Loads a reservation only when the caller holds its token (stored on the guest's device). */
async function ownReservation(input: z.input<typeof ownSchema>) {
  const parsed = ownSchema.safeParse(input)
  if (!parsed.success) return null
  const wedding = await openWedding(parsed.data.slug)
  if (!wedding) return null
  const payload = await getPayloadClient()
  const doc = await payload.findByID({ collection: 'gift-reservations', id: parsed.data.id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!doc || relId(doc.wedding) !== wedding.id) return null
  const a = Buffer.from(doc.token)
  const b = Buffer.from(parsed.data.token)
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null
  return { payload, doc, slug: parsed.data.slug }
}

export async function cancelReservationAction(input: z.input<typeof ownSchema>): Promise<{ ok: true } | { ok: false; error: GiftErrorKey }> {
  try {
    const own = await ownReservation(input)
    if (!own) return { ok: false, error: 'notYours' }
    await own.payload.delete({ collection: 'gift-reservations', id: own.doc.id, overrideAccess: true })
    refresh(own.slug)
    return { ok: true }
  } catch (error) {
    console.error('[gifts] cancel failed', error)
    return { ok: false, error: 'generic' }
  }
}

export async function markPurchasedAction(input: z.input<typeof ownSchema> & { purchased: boolean }): Promise<{ ok: true } | { ok: false; error: GiftErrorKey }> {
  try {
    const own = await ownReservation(input)
    if (!own) return { ok: false, error: 'notYours' }
    await own.payload.update({ collection: 'gift-reservations', id: own.doc.id, data: { status: input.purchased ? 'purchased' : 'reserved' }, overrideAccess: true })
    refresh(own.slug)
    return { ok: true }
  } catch (error) {
    console.error('[gifts] update failed', error)
    return { ok: false, error: 'generic' }
  }
}
