import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { getCurrentUser, resolveActiveWedding } from '@/lib/session'

import { OnboardingWizard } from '../OnboardingWizard'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Onboarding')
  return { title: t('metaTitle') }
}

/** The step-by-step form, kept as an alternative to the chat. */
export default async function OnboardingFormPage({
  searchParams,
}: {
  searchParams: Promise<{ newClient?: string }>
}) {
  const locale = await getLocale()
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/onboarding/form'))

  const { newClient } = await searchParams
  const isPlanner = user.role === 'agency_planner' || user.role === 'super_admin'
  const creatingClient = isPlanner && newClient === 'true'

  const active = creatingClient ? null : await resolveActiveWedding(user)
  if (active?.onboardingCompleted) localeRedirect({ href: '/dashboard', locale })
  if (!active && !['agency_planner', 'couple', 'super_admin'].includes(user.role)) localeRedirect({ href: '/dashboard', locale })

  const agencyMode = isPlanner && (creatingClient || !active || active.mode === 'agency')

  return (
    <OnboardingWizard
      agencyMode={agencyMode}
      wedding={
        active
          ? {
              id: active.id,
              title: active.title,
              weddingDate: active.weddingDate ?? '',
              city: active.city ?? '',
              estimatedGuests: active.estimatedGuests ?? null,
              currency: active.currency ?? 'EUR',
            }
          : null
      }
    />
  )
}
