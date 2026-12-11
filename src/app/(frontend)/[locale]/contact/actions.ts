'use server'

import { getLocale, getTranslations } from 'next-intl/server'
import { z } from 'zod'

import { getPayloadClient } from '@/lib/session'

type Translator = Awaited<ReturnType<typeof getTranslations<'Site.contact'>>>

const buildSchema = (t: Translator) =>
  z.object({
    name: z.string().trim().min(2, t('errors.name')).max(120),
    email: z.email(t('errors.email')).trim().toLowerCase().max(254),
    subject: z.string().trim().min(2, t('errors.subject')).max(160),
    message: z.string().trim().min(10, t('errors.message')).max(5000),
  })

export type ContactState = {
  ok?: boolean
  email?: string
  error?: string
  fieldErrors?: Partial<Record<string, string[]>>
  values?: Record<string, string>
}

/** Messages one address may send in the window below. */
const RATE_LIMIT = 3
const RATE_WINDOW_MS = 10 * 60 * 1000

/** Public contact form: validates, filters bots, rate-limits per email, stores in Contact messages. */
export async function contactAction(_prev: ContactState, formData: FormData): Promise<ContactState> {
  const values = Object.fromEntries(
    [...formData.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION')),
  ) as Record<string, string>
  const [t, locale] = await Promise.all([getTranslations('Site.contact'), getLocale()])

  // Honeypot: people never see this field, bots fill it in. Pretend success.
  if (values.website) return { ok: true, email: values.email }

  const parsed = buildSchema(t).safeParse(values)
  if (!parsed.success) {
    return { error: t('errors.review'), fieldErrors: z.flattenError(parsed.error).fieldErrors, values }
  }

  try {
    const payload = await getPayloadClient()
    const recent = await payload.count({
      collection: 'contact-messages',
      where: {
        and: [{ email: { equals: parsed.data.email } }, { createdAt: { greater_than: new Date(Date.now() - RATE_WINDOW_MS).toISOString() } }],
      },
      overrideAccess: true,
    })
    if (recent.totalDocs >= RATE_LIMIT) return { error: t('errors.tooMany'), values }

    await payload.create({
      collection: 'contact-messages',
      data: { ...parsed.data, status: 'new', locale },
      overrideAccess: true,
    })
    return { ok: true, email: parsed.data.email }
  } catch (err) {
    console.error('[contact] could not save message', err)
    return { error: t('errors.generic'), values }
  }
}
