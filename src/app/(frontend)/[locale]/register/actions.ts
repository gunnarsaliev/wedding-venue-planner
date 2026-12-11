'use server'

import config from '@payload-config'
import { login } from '@payloadcms/next/auth'
import { getLocale, getTranslations } from 'next-intl/server'
import { z } from 'zod'

import { redirect } from '@/i18n/navigation'
import { getPayloadClient } from '@/lib/session'

type Translator = Awaited<ReturnType<typeof getTranslations<'Register'>>>

const buildSchema = (t: Translator) =>
  z.object({
    accountType: z.enum(['couple', 'agency'], { error: t('errors.accountType') }),
    name: z.string().trim().min(2, t('errors.name')).max(120),
    email: z.email(t('errors.email')).trim().toLowerCase(),
    password: z.string().min(8, t('errors.password')).max(128),
    agencyName: z.string().trim().max(160).optional(),
    weddingTitle: z.string().trim().max(160).optional(),
  })

export type RegisterState = {
  error?: string
  fieldErrors?: Partial<Record<string, string[]>>
  values?: Record<string, string>
  /** The email already has an account: the form offers sign-in / password reset. */
  emailTaken?: boolean
}

export async function registerAction(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const values = Object.fromEntries(
    [...formData.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION')),
  ) as Record<string, string>
  const safeValues = { ...values, password: '' }
  const [t, locale] = await Promise.all([getTranslations('Register'), getLocale()])

  const parsed = buildSchema(t).safeParse(values)
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values: safeValues }
  }
  const data = parsed.data
  if (data.accountType === 'agency' && !data.agencyName) {
    return { fieldErrors: { agencyName: [t('errors.agencyName')] }, values: safeValues }
  }

  const payload = await getPayloadClient()
  const existing = await payload.count({ collection: 'users', where: { email: { equals: data.email } }, overrideAccess: true })
  if (existing.totalDocs > 0) {
    return { fieldErrors: { email: [t('errors.emailTaken')] }, values: safeValues, emailTaken: true }
  }

  try {
    const user = await payload.create({
      collection: 'users',
      data: {
        name: data.name,
        email: data.email,
        password: data.password,
        role: data.accountType === 'agency' ? 'agency_planner' : 'couple',
        agencyName: data.accountType === 'agency' ? data.agencyName : undefined,
      },
      overrideAccess: true,
    })

    if (data.accountType === 'couple') {
      await payload.create({
        collection: 'weddings',
        data: {
          title: data.weddingTitle || t('defaultWeddingTitle', { name: data.name.split(' ')[0] }),
          slug: '', // generated from the title
          mode: 'couple',
          owner: user.id,
          coupleUsers: [user.id],
          onboardingCompleted: false,
        },
        overrideAccess: true,
      })
    }

    await login({ collection: 'users', config, email: data.email, password: data.password })
  } catch (error) {
    console.error('Registration failed', error)
    return { error: t('errors.generic'), values: safeValues }
  }

  redirect({ href: data.accountType === 'couple' ? '/onboarding' : '/dashboard', locale })
}
