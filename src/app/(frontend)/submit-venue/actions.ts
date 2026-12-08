'use server'

import config from '@payload-config'
import { getPayload } from 'payload'
import { z } from 'zod'

import { venueIntakeSchema, type VenueIntakeState } from './schema'

const HONEYPOT_FIELD = 'company_fax'

export async function submitVenue(
  slug: string,
  _prev: VenueIntakeState,
  formData: FormData,
): Promise<VenueIntakeState> {
  const values: Record<string, string> = {}
  for (const [key, value] of formData.entries()) {
    if (typeof value === 'string' && !key.startsWith('$ACTION')) values[key] = value
  }

  // Bots fill every field; quietly pretend success
  if (values[HONEYPOT_FIELD]) {
    return { status: 'success', venueName: values.name || 'your venue' }
  }

  const parsed = venueIntakeSchema.safeParse(values)
  if (!parsed.success) {
    return {
      status: 'error',
      message: 'A few answers need another look. Please review the highlighted fields.',
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    }
  }

  try {
    const payload = await getPayload({ config })
    const { docs } = await payload.find({
      collection: 'weddings',
      where: { slug: { equals: slug } },
      limit: 1,
      depth: 0,
      select: { slug: true },
      overrideAccess: true,
    })
    const wedding = docs[0]
    if (!wedding) {
      return { status: 'error', message: 'This questionnaire link is no longer valid.', fieldErrors: {}, values }
    }
    const doc = await payload.create({
      collection: 'locations',
      data: { ...parsed.data, wedding: wedding.id, status: 'Inquiry Sent' },
      overrideAccess: true,
    })
    return { status: 'success', venueName: doc.name }
  } catch (error) {
    console.error('Venue questionnaire submission failed', error)
    return {
      status: 'error',
      message: 'We couldn’t save your questionnaire just now. Please try again in a moment.',
      fieldErrors: {},
      values,
    }
  }
}
