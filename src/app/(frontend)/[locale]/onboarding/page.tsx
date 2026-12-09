import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { getCurrentUser, resolveActiveWedding } from '@/lib/session'

import { OnboardingChat } from './OnboardingChat'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Onboarding')
  return { title: t('metaTitle') }
}

/** Main onboarding: a conversation with Eve. The form lives at /onboarding/form. */
export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ newClient?: string }>
}) {
  const locale = await getLocale()
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/onboarding'))

  const { newClient } = await searchParams
  const isPlanner = user.role === 'agency_planner' || user.role === 'super_admin'
  const creatingClient = isPlanner && newClient === 'true'

  const active = creatingClient ? null : await resolveActiveWedding(user)
  if (active?.onboardingCompleted) localeRedirect({ href: '/dashboard', locale })
  if (!active && !['agency_planner', 'couple', 'super_admin'].includes(user.role)) localeRedirect({ href: '/dashboard', locale })

  const agencyMode = isPlanner && (creatingClient || !active || active.mode === 'agency')

  return (
    <OnboardingChat
      userName={user.name}
      agencyMode={agencyMode}
      newClient={creatingClient}
      knownTitle={active && !active.onboardingCompleted ? active.title : null}
    />
  )
}
