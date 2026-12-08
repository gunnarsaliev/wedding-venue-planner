'use server'

import { z } from 'zod'

import { GUEST_TYPES } from '@/lib/constants'
import { getPayloadClient } from '@/lib/session'

const schema = z.object({
  fullName: z.string().trim().min(2, 'Please enter your full name').max(160),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200)
    .optional()
    .refine((v) => !v || z.email().safeParse(v).success, { message: 'Please enter a valid email' }),
  rsvpStatus: z.enum(['Attending', 'Declined'], { error: 'Please let us know if you can attend' }),
  guestType: z.enum(GUEST_TYPES).default('Adult'),
  dietaryRestrictions: z.string().trim().max(300).optional(),
  needsAccommodation: z
    .string()
    .optional()
    .transform((v) => v === 'on'),
  songRequest: z.string().trim().max(200).optional(),
})

export type RsvpState =
  | { status: 'idle' }
  | { status: 'error'; message: string; fieldErrors: Partial<Record<string, string[]>>; values: Record<string, string> }
  | { status: 'success'; attending: boolean; name: string }

export async function submitRsvp(slug: string, _prev: RsvpState, formData: FormData): Promise<RsvpState> {
  const values = Object.fromEntries(
    [...formData.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION')),
  ) as Record<string, string>

  if (values.website_url) return { status: 'success', attending: true, name: values.fullName || 'friend' } // honeypot

  const parsed = schema.safeParse(values)
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'Please check the highlighted fields.',
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    }
  }
  const data = parsed.data

  try {
    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      collection: 'weddings',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
      select: { slug: true },
      overrideAccess: true,
    })
    const wedding = docs[0]
    if (!wedding) return { status: 'error', message: 'This RSVP link is no longer valid.', fieldErrors: {}, values }

    const guestData = {
      fullName: data.fullName,
      email: data.email || undefined,
      rsvpStatus: data.rsvpStatus,
      guestType: data.guestType,
      dietaryRestrictions: data.dietaryRestrictions || undefined,
      needsAccommodation: data.needsAccommodation,
      songRequest: data.songRequest || undefined,
    }

    // Guests already on the list (matched by email) update their RSVP instead of duplicating
    const existing = data.email
      ? await payload.find({
          collection: 'guests',
          where: { and: [{ wedding: { equals: wedding.id } }, { email: { equals: data.email } }] },
          limit: 1,
          depth: 0,
          select: { email: true },
          overrideAccess: true,
        })
      : null

    if (existing?.docs[0]) {
      await payload.update({ collection: 'guests', id: existing.docs[0].id, data: guestData, overrideAccess: true })
    } else {
      await payload.create({ collection: 'guests', data: { ...guestData, wedding: wedding.id }, overrideAccess: true })
    }
    return { status: 'success', attending: data.rsvpStatus === 'Attending', name: data.fullName.split(' ')[0] }
  } catch (error) {
    console.error('RSVP failed', error)
    return { status: 'error', message: 'We couldn’t save your RSVP. Please try again.', fieldErrors: {}, values }
  }
}
