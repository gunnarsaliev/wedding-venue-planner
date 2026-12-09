'use server'

import config from '@payload-config'
import { getTranslations } from 'next-intl/server'
import { getPayload } from 'payload'
import { z } from 'zod'

import { getPublicWedding } from '@/lib/cache/publicData'

import { buildVenueIntakeSchema, type VenueIntakeState } from './schema'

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

  const t = await getTranslations('VenueIntake')

  // Bots fill every field; quietly pretend success
  if (values[HONEYPOT_FIELD]) {
    return { status: 'success', venueName: values.name || t('yourVenue') }
  }

  const parsed = buildVenueIntakeSchema(t).safeParse(values)
  if (!parsed.success) {
    return {
      status: 'error',
      message: t('errors.review'),
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    }
  }

  try {
    const payload = await getPayload({ config })
    const wedding = await getPublicWedding(slug)
    if (!wedding) {
      return { status: 'error', message: t('errors.invalidLink'), fieldErrors: {}, values }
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
      message: t('errors.generic'),
      fieldErrors: {},
      values,
    }
  }
}
