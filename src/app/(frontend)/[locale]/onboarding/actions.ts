'use server'

import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import type { Locale } from '@/i18n/locales'
import { loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import {
  CURRENCIES,
  EXPENSE_CATEGORIES,
  ONBOARDING_FUNDING_SOURCES,
  PRIORITIES,
  type ExpenseCategory,
} from '@/lib/constants'
import { finishOnboarding, rememberActiveWedding } from '@/lib/onboarding/finishOnboarding'
import { getCurrentUser, getPayloadClient } from '@/lib/session'

type Translator = Awaited<ReturnType<typeof getTranslations<'Onboarding'>>>

const buildSchemas = (t: Translator) => {
  const money = z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v.replace(/[,\s]/g, '')) : 0))
    .pipe(z.number({ error: t('errors.number') }).min(0, t('errors.min0')).max(100_000_000))

  const optionalEmail = z
    .string()
    .trim()
    .toLowerCase()
    .optional()
    .refine((v) => !v || z.email().safeParse(v).success, { message: t('errors.email') })

  const schema = z.object({
    weddingId: z.string().optional(),
    title: z.string().trim().min(2, t('nameWedding')).max(160),
    weddingDate: z
      .string()
      .optional()
      .refine((v) => !v || !Number.isNaN(Date.parse(v)), { message: t('errors.date') }),
    city: z.string().trim().max(120).optional(),
    estimatedGuests: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? Number(v) : undefined))
      .pipe(z.number({ error: t('errors.number') }).int(t('errors.wholeNumber')).min(0).max(5000).optional()),
    currency: z.enum(CURRENCIES).default('EUR'),
    partnerName: z.string().trim().max(120).optional(),
    partnerEmail: optionalEmail,
    coordinatorName: z.string().trim().max(120).optional(),
    coordinatorEmail: optionalEmail,
  })
  return { money, schema }
}

export type OnboardingState = {
  error?: string
  fieldErrors?: Partial<Record<string, string[]>>
}

export async function completeOnboardingAction(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const [t, locale] = await Promise.all([getTranslations('Onboarding'), getLocale()])
  const { money, schema } = buildSchemas(t)
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/onboarding'))

  const raw = Object.fromEntries(
    [...formData.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION')),
  ) as Record<string, string>
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    return {
      error: t('errors.review'),
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
    }
  }
  const input = parsed.data

  // Funding & category targets (step 2)
  const funding: Record<string, number> = {}
  const fieldErrors: Record<string, string[]> = {}
  for (const { key } of ONBOARDING_FUNDING_SOURCES) {
    const r = money.safeParse(raw[`funding_${key}`])
    if (r.success) funding[key] = r.data
    else fieldErrors[`funding_${key}`] = [r.error.issues[0]?.message ?? t('errors.invalidAmount')]
  }
  const targets: Partial<Record<ExpenseCategory, number>> = {}
  EXPENSE_CATEGORIES.forEach((category, i) => {
    const r = money.safeParse(raw[`target_${i}`])
    if (r.success) targets[category] = r.data
    else fieldErrors[`target_${i}`] = [r.error.issues[0]?.message ?? t('errors.invalidAmount')]
  })
  if (Object.keys(fieldErrors).length) {
    return { error: t('errors.funding'), fieldErrors }
  }

  const validPriorities = new Set<string>(PRIORITIES.map((p) => p.value))
  const priorities = formData
    .getAll('priorities')
    .map(String)
    .filter((p) => validPriorities.has(p)) as (typeof PRIORITIES)[number]['value'][]

  const payload = await getPayloadClient()
  const result = await finishOnboarding({
    payload,
    user,
    locale: locale as Locale,
    input: {
      ...input,
      weddingId: input.weddingId ? Number(input.weddingId) : null,
      priorities,
      funding,
      targets,
    },
  })
  if (!result.ok) return { error: t(`errors.${result.error}`) }

  await rememberActiveWedding(result.weddingId)
  localeRedirect({ href: '/dashboard', locale })
}
