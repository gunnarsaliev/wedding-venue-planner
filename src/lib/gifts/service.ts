/**
 * Gift list reads shared by the guest page, the couple's dashboard and Eve.
 * Reservations are read with overrideAccess (the collection is closed to
 * everyone but super admins), so every caller decides what it may reveal:
 * - guests: availability only, never who reserved
 * - couple: names and messages only when the list isn't in surprise mode
 * Keep free of `server-only` imports: the Payload CLI loads Eve's tools.
 */
import type { Payload } from 'payload'

import { relId } from '@/lib/relation'
import type { Gift, GiftReservation } from '@/payload-types'

import { giftProgress, type GiftKind, type GiftPriority, type GiftProgress, type ReservationStatus } from './logic'

export type GiftView = {
  id: number
  kind: GiftKind
  title: string
  description: string | null
  url: string | null
  imageUrl: string | null
  price: number | null
  quantity: number
  goal: number | null
  priority: GiftPriority
  hidden: boolean
  received: boolean
  order: number
  progress: GiftProgress
}

export type ReservationView = {
  id: number
  giftId: number
  /** null while the list is in surprise mode */
  name: string | null
  email: string | null
  message: string | null
  fromGuestList: boolean
  quantity: number
  amount: number | null
  status: ReservationStatus
  thanked: boolean
  createdAt: string
}

const toGift = (g: Gift, reservations: GiftReservation[]): GiftView => ({
  id: g.id,
  kind: g.kind,
  title: g.title,
  description: g.description ?? null,
  url: g.url ?? null,
  imageUrl: g.imageUrl ?? null,
  price: g.price ?? null,
  quantity: g.quantity ?? 1,
  goal: g.goal ?? null,
  priority: (g.priority ?? 'niceToHave') as GiftPriority,
  hidden: Boolean(g.hidden),
  received: Boolean(g.received),
  order: g.order ?? 0,
  progress: giftProgress(
    { kind: g.kind, quantity: g.quantity, goal: g.goal },
    reservations.map((r) => ({ quantity: r.quantity, amount: r.amount, status: r.status })),
  ),
})

async function loadRaw(payload: Payload, weddingId: number) {
  const [gifts, reservations] = await Promise.all([
    payload.find({ collection: 'gifts', where: { wedding: { equals: weddingId } }, sort: ['order', 'createdAt'], depth: 0, pagination: false, limit: 1000, overrideAccess: true }),
    payload.find({ collection: 'gift-reservations', where: { wedding: { equals: weddingId } }, sort: 'createdAt', depth: 0, pagination: false, limit: 10000, overrideAccess: true }),
  ])
  const byGift = new Map<number, GiftReservation[]>()
  for (const r of reservations.docs) {
    const id = relId(r.gift)
    if (id) byGift.set(id, [...(byGift.get(id) ?? []), r])
  }
  return { gifts: gifts.docs, byGift }
}

/** What guests see: visible gifts with availability. No reservation details at all. */
export async function loadPublicGifts(payload: Payload, weddingId: number): Promise<GiftView[]> {
  const { gifts, byGift } = await loadRaw(payload, weddingId)
  return gifts.filter((g) => !g.hidden).map((g) => toGift(g, byGift.get(g.id) ?? []))
}

/** What the couple sees: every gift and its reservations, anonymised in surprise mode. */
export async function loadCoupleGifts(payload: Payload, weddingId: number, { surprise }: { surprise: boolean }) {
  const { gifts, byGift } = await loadRaw(payload, weddingId)
  const reservations: ReservationView[] = [...byGift.values()].flat().map((r) => ({
    id: r.id,
    giftId: relId(r.gift)!,
    name: surprise ? null : r.name,
    email: surprise ? null : (r.email ?? null),
    message: surprise ? null : (r.message ?? null),
    fromGuestList: Boolean(relId(r.guest)),
    quantity: r.quantity ?? 1,
    amount: r.amount ?? null,
    status: (r.status ?? 'reserved') as ReservationStatus,
    thanked: Boolean(r.thanked),
    createdAt: r.createdAt,
  }))
  return { gifts: gifts.map((g) => toGift(g, byGift.get(g.id) ?? [])), reservations }
}
