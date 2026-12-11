/**
 * Gift list rules shared by the couple's dashboard, the guest page, server actions and Eve.
 * Pure functions: no I/O.
 */

export const GIFT_KINDS = ['item', 'fund'] as const
export type GiftKind = (typeof GIFT_KINDS)[number]

export const GIFT_PRIORITIES = ['mustHave', 'niceToHave'] as const
export type GiftPriority = (typeof GIFT_PRIORITIES)[number]

export const RESERVATION_STATUSES = ['reserved', 'purchased'] as const
export type ReservationStatus = (typeof RESERVATION_STATUSES)[number]

export const MAX_GIFT_QUANTITY = 100
export const MAX_PLEDGE = 1_000_000

export type GiftLike = { kind: GiftKind; quantity?: number | null; goal?: number | null }
export type ReservationLike = { quantity?: number | null; amount?: number | null; status?: ReservationStatus | null }

export type GiftProgress = {
  /** Items: units wanted. Funds: the goal (0 = open-ended). */
  wanted: number
  /** Items: units reserved or bought. Funds: total pledged. */
  taken: number
  /** Items: units guests bought (marked by them). Funds: unused (0). */
  purchased: number
  /** Items: units still available to reserve. Funds: amount left to the goal (Infinity when open-ended). */
  remaining: number
  /** 0–100 */
  percent: number
  /** Items: nothing left to reserve. Funds: goal reached. */
  complete: boolean
}

export function giftProgress(gift: GiftLike, reservations: ReservationLike[]): GiftProgress {
  if (gift.kind === 'fund') {
    const goal = Math.max(0, gift.goal ?? 0)
    const taken = reservations.reduce((n, r) => n + Math.max(0, r.amount ?? 0), 0)
    return {
      wanted: goal,
      taken,
      purchased: 0,
      remaining: goal ? Math.max(0, goal - taken) : Number.POSITIVE_INFINITY,
      percent: goal ? Math.min(100, Math.round((taken / goal) * 100)) : 0,
      complete: goal > 0 && taken >= goal,
    }
  }
  const wanted = Math.max(1, gift.quantity ?? 1)
  const taken = reservations.reduce((n, r) => n + Math.max(1, r.quantity ?? 1), 0)
  const purchased = reservations.filter((r) => r.status === 'purchased').reduce((n, r) => n + Math.max(1, r.quantity ?? 1), 0)
  return {
    wanted,
    taken,
    purchased,
    remaining: Math.max(0, wanted - taken),
    percent: Math.min(100, Math.round((taken / wanted) * 100)),
    complete: taken >= wanted,
  }
}

/** Why a reservation can't be accepted, or null when it can. */
export function reservationProblem(
  gift: GiftLike & { hidden?: boolean | null },
  existing: ReservationLike[],
  request: { quantity?: number; amount?: number },
): 'unavailable' | 'tooMany' | 'badAmount' | null {
  if (gift.hidden) return 'unavailable'
  const progress = giftProgress(gift, existing)
  if (gift.kind === 'fund') {
    const amount = request.amount ?? 0
    if (!(amount > 0) || amount > MAX_PLEDGE) return 'badAmount'
    return null
  }
  const qty = request.quantity ?? 1
  if (!Number.isInteger(qty) || qty < 1) return 'tooMany'
  if (progress.remaining <= 0) return 'unavailable'
  if (qty > progress.remaining) return 'tooMany'
  return null
}
