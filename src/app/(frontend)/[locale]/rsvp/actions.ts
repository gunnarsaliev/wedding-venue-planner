'use server'

import { getTranslations } from 'next-intl/server'
import { z } from 'zod'

import { GUEST_TYPES } from '@/lib/constants'
import { getPublicWedding } from '@/lib/cache/publicData'
import { getPayloadClient } from '@/lib/session'

type Translator = Awaited<ReturnType<typeof getTranslations<'Rsvp'>>>

const buildSchema = (t: Translator) =>
  z.object({
  fullName: z.string().trim().min(2, t('errors.fullName')).max(160),
  rsvpStatus: z.enum(['Attending', 'Declined'], { error: t('errors.rsvpStatus') }),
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
  | { status: 'success'; attending: boolean; name: string; values?: Record<string, string> }

/**
 * `guestSlug` is set when the RSVP comes from a guest's personal link
 * (/rsvp/[slug]/[guestSlug]): that guest is updated. Otherwise a new guest is added.
 */
export async function submitRsvp(slug: string, guestSlug: string | null, _prev: RsvpState, formData: FormData): Promise<RsvpState> {
  const values = Object.fromEntries(
    [...formData.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION')),
  ) as Record<string, string>

  const t = await getTranslations('Rsvp')
  if (values.website_url) return { status: 'success', attending: true, name: values.fullName || t('friend') } // honeypot

  const parsed = buildSchema(t).safeParse(values)
  if (!parsed.success) {
    return {
      status: 'error',
      message: t('errors.review'),
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    }
  }
  const data = parsed.data

  try {
    const payload = await getPayloadClient()
    const wedding = await getPublicWedding(slug)
    if (!wedding) return { status: 'error', message: t('errors.invalidLink'), fieldErrors: {}, values }

    const guestData = {
      fullName: data.fullName,
      rsvpStatus: data.rsvpStatus,
      guestType: data.guestType,
      dietaryRestrictions: data.dietaryRestrictions || undefined,
      needsAccommodation: data.needsAccommodation,
      songRequest: data.songRequest || undefined,
    }

    if (guestSlug) {
      const { docs: guests } = await payload.find({
        collection: 'guests',
        where: { and: [{ wedding: { equals: wedding.id } }, { slug: { equals: guestSlug } }] },
        limit: 1,
        depth: 0,
        select: { slug: true },
        overrideAccess: true,
      })
      if (!guests[0]) return { status: 'error', message: t('errors.invalidLink'), fieldErrors: {}, values }
      await payload.update({ collection: 'guests', id: guests[0].id, data: guestData, overrideAccess: true })
    } else {
      await payload.create({ collection: 'guests', data: { ...guestData, wedding: wedding.id }, overrideAccess: true })
    }
    return { status: 'success', attending: data.rsvpStatus === 'Attending', name: data.fullName.split(' ')[0], values }
  } catch (error) {
    console.error('RSVP failed', error)
    return { status: 'error', message: t('errors.generic'), fieldErrors: {}, values }
  }
}
