import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { getCurrentUser, resolveActiveWedding } from '@/lib/session'

import { OnboardingWizard } from './OnboardingWizard'

export const metadata: Metadata = { title: 'Set up your wedding' }

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ newClient?: string }>
}) {
  const user = await getCurrentUser()
  if (!user) redirect('/admin/login?redirect=%2Fonboarding')

  const { newClient } = await searchParams
  const isPlanner = user.role === 'agency_planner' || user.role === 'super_admin'
  const creatingClient = isPlanner && newClient === 'true'

  const active = creatingClient ? null : await resolveActiveWedding(user)
  if (active?.onboardingCompleted) redirect('/dashboard')
  if (!active && !['agency_planner', 'couple', 'super_admin'].includes(user.role)) redirect('/dashboard')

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
