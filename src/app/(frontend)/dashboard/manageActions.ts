'use server'

/**
 * Server actions for the guest manager and the timeline editor.
 * Every write runs as the signed-in user with `overrideAccess: false`, so
 * workspace isolation and role rules (e.g. vendors can't touch guests) apply.
 */
import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { canAccessWedding } from '@/access/workspaceAccess'
import { GUEST_SIDES, GUEST_TYPES, RSVP_STATUSES, TIMELINE_AUDIENCES } from '@/lib/constants'
import { getCurrentUser, getPayloadClient } from '@/lib/session'

export type FormState =
  | { status: 'idle' }
  | { status: 'success'; message: string; savedAt: number }
  | { status: 'error'; message: string; fieldErrors?: Partial<Record<string, string[]>> }

export type ActionResult = { ok: true } | { ok: false; error: string }

/** Form values as an object, with empty strings dropped so optional fields stay optional. */
function formValues(formData: FormData) {
  return Object.fromEntries(
    [...formData.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION') && v.trim() !== ''),
  ) as Record<string, string>
}

async function context(weddingId: number) {
  const user = await getCurrentUser()
  if (!user) throw new ActionError('Please sign in again.')
  const payload = await getPayloadClient()
  if (!(await canAccessWedding(payload, user, weddingId))) throw new ActionError('You don’t have access to this wedding.')
  return { user, payload, asUser: { user, overrideAccess: false as const } }
}

class ActionError extends Error {}

function failure(error: unknown, fallback: string) {
  if (error instanceof ActionError) return error.message
  console.error(error)
  const message = error instanceof Error ? error.message : ''
  return /forbidden|not allowed/i.test(message) ? 'You don’t have permission to do that.' : fallback
}

const refresh = () => {
  revalidatePath('/dashboard')
  revalidatePath('/dashboard/guests')
}

/* ------------------------------------------------------------------ */
/* Guests                                                              */
/* ------------------------------------------------------------------ */

const guestSchema = z.object({
  weddingId: z.coerce.number().int(),
  id: z.coerce.number().int().optional(),
  fullName: z.string().trim().min(1, 'Add the guest’s name').max(160),
  email: z.email('Enter a valid email').max(200).optional(),
  phone: z.string().trim().max(50).optional(),
  side: z.enum(GUEST_SIDES).optional(),
  groupOrFamily: z.string().trim().max(120).optional(),
  guestType: z.enum(GUEST_TYPES).optional(),
  rsvpStatus: z.enum(RSVP_STATUSES).optional(),
  tableNumber: z.string().trim().max(20).optional(),
  dietaryRestrictions: z.string().trim().max(300).optional(),
  needsAccommodation: z.literal('on').optional(),
  assignedHotel: z.coerce.number().int().optional(),
  songRequest: z.string().trim().max(200).optional(),
})

export async function saveGuestAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = guestSchema.safeParse(formValues(formData))
  if (!parsed.success) {
    return { status: 'error', message: 'Please check the highlighted fields.', fieldErrors: z.flattenError(parsed.error).fieldErrors }
  }
  const { weddingId, id, needsAccommodation, assignedHotel, ...fields } = parsed.data
  try {
    const { payload, asUser } = await context(weddingId)
    // On edit, cleared optional fields must be saved as empty, not left unchanged
    const data = {
      email: null,
      phone: null,
      side: null,
      groupOrFamily: null,
      tableNumber: null,
      dietaryRestrictions: null,
      songRequest: null,
      ...fields,
      guestType: fields.guestType ?? 'Adult',
      rsvpStatus: fields.rsvpStatus ?? 'Pending',
      needsAccommodation: needsAccommodation === 'on',
      assignedHotel: needsAccommodation === 'on' ? (assignedHotel ?? null) : null,
    }
    if (id) {
      const existing = await payload.findByID({ collection: 'guests', id, depth: 0, ...asUser })
      const existingWedding = typeof existing.wedding === 'object' ? existing.wedding.id : existing.wedding
      if (existingWedding !== weddingId) throw new ActionError('This guest belongs to another wedding.')
      await payload.update({ collection: 'guests', id, data, ...asUser })
    } else {
      await payload.create({ collection: 'guests', data: { ...data, wedding: weddingId }, ...asUser })
    }
    refresh()
    return { status: 'success', message: id ? `${fields.fullName} updated` : `${fields.fullName} added`, savedAt: Date.now() }
  } catch (error) {
    return { status: 'error', message: failure(error, 'Couldn’t save this guest. Please try again.') }
  }
}

export async function setGuestRsvpAction(weddingId: number, guestId: number, rsvpStatus: string): Promise<ActionResult> {
  const status = z.enum(RSVP_STATUSES).safeParse(rsvpStatus)
  if (!status.success) return { ok: false, error: 'Unknown RSVP status' }
  try {
    const { payload, asUser } = await context(weddingId)
    await payload.update({
      collection: 'guests',
      where: { and: [{ id: { equals: guestId } }, { wedding: { equals: weddingId } }] },
      data: { rsvpStatus: status.data },
      ...asUser,
    })
    refresh()
    return { ok: true }
  } catch (error) {
    return { ok: false, error: failure(error, 'Couldn’t update the RSVP.') }
  }
}

export async function deleteGuestAction(weddingId: number, guestId: number): Promise<ActionResult> {
  try {
    const { payload, asUser } = await context(weddingId)
    const res = await payload.delete({
      collection: 'guests',
      where: { and: [{ id: { equals: guestId } }, { wedding: { equals: weddingId } }] },
      ...asUser,
    })
    if (res.docs.length === 0) return { ok: false, error: 'Guest not found.' }
    refresh()
    return { ok: true }
  } catch (error) {
    return { ok: false, error: failure(error, 'Couldn’t remove this guest.') }
  }
}

/* ------------------------------------------------------------------ */
/* Timeline                                                            */
/* ------------------------------------------------------------------ */

const timelineSchema = z.object({
  weddingId: z.coerce.number().int(),
  id: z.coerce.number().int().optional(),
  timeSlot: z
    .string()
    .trim()
    .transform((v) => (/^\d:\d\d$/.test(v) ? `0${v}` : v))
    .pipe(z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24h time, e.g. 16:30')),
  title: z.string().trim().min(1, 'Add a title').max(160),
  locationArea: z.string().trim().max(120).optional(),
  audience: z.enum(TIMELINE_AUDIENCES).default('Public Guest Program'),
  notes: z.string().trim().max(2000).optional(),
})

export async function saveTimelineItemAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = timelineSchema.safeParse(formValues(formData))
  if (!parsed.success) {
    return { status: 'error', message: 'Please check the highlighted fields.', fieldErrors: z.flattenError(parsed.error).fieldErrors }
  }
  const { weddingId, id, ...fields } = parsed.data
  try {
    const { payload, asUser } = await context(weddingId)
    const data = { locationArea: null, notes: null, ...fields }
    if (id) {
      const res = await payload.update({
        collection: 'wedding-timeline',
        where: { and: [{ id: { equals: id } }, { wedding: { equals: weddingId } }] },
        data,
        ...asUser,
      })
      if (res.docs.length === 0) throw new ActionError('Timeline item not found.')
    } else {
      await payload.create({ collection: 'wedding-timeline', data: { ...data, wedding: weddingId }, ...asUser })
    }
    refresh()
    return { status: 'success', message: id ? 'Saved' : `Added ${fields.timeSlot} ${fields.title}`, savedAt: Date.now() }
  } catch (error) {
    return { status: 'error', message: failure(error, 'Couldn’t save this item. Please try again.') }
  }
}

export async function deleteTimelineItemAction(weddingId: number, id: number): Promise<ActionResult> {
  try {
    const { payload, asUser } = await context(weddingId)
    const res = await payload.delete({
      collection: 'wedding-timeline',
      where: { and: [{ id: { equals: id } }, { wedding: { equals: weddingId } }] },
      ...asUser,
    })
    if (res.docs.length === 0) return { ok: false, error: 'Item not found.' }
    refresh()
    return { ok: true }
  } catch (error) {
    return { ok: false, error: failure(error, 'Couldn’t remove this item.') }
  }
}
