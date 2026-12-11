import 'server-only'

import { cookies } from 'next/headers'
import type { Payload } from 'payload'

import { canAccessWedding } from '@/access/workspaceAccess'
import type { Locale } from '@/i18n/locales'
import type { Currency, ExpenseCategory, Priority } from '@/lib/constants'
import { relIds } from '@/lib/relation'
import { seedWeddingBudget, seedWeddingTasks, seedWeddingTimeline } from '@/lib/seedWeddingData'
import { ACTIVE_WEDDING_COOKIE } from '@/lib/session'
import { createInvite } from '@/lib/team/service'
import type { User } from '@/payload-types'

/** Everything onboarding collects, whether from the form wizard or the chat. */
export type OnboardingInput = {
  /** Finish setting up this existing (not yet onboarded) wedding instead of creating one. */
  weddingId?: number | null
  title: string
  /** ISO date (YYYY-MM-DD) or null when not decided yet. */
  weddingDate?: string | null
  city?: string | null
  estimatedGuests?: number | null
  currency: Currency
  priorities: Priority[]
  /** Pledged amounts keyed by `ONBOARDING_FUNDING_SOURCES[].key`. */
  funding: Record<string, number>
  targets: Partial<Record<ExpenseCategory, number>>
  partnerName?: string | null
  partnerEmail?: string | null
  coordinatorName?: string | null
  coordinatorEmail?: string | null
}

export type OnboardingResult = { ok: true; weddingId: number } | { ok: false; error: 'noAccess' | 'cannotCreate' | 'generic' }

/** Roles that may create a wedding of their own. */
export const canCreateWedding = (user: User) => ['agency_planner', 'couple', 'super_admin'].includes(user.role)

/** The existing account with this email, if any. */
async function findUserId(payload: Payload, email: string): Promise<number | null> {
  const { docs } = await payload.find({
    collection: 'users',
    where: { email: { equals: email.trim().toLowerCase() } },
    limit: 1,
    depth: 0,
    select: {},
    overrideAccess: true,
  })
  return docs[0]?.id ?? null
}

/**
 * Creates (or completes) the wedding, invites partner/coordinator, and seeds the
 * starter checklist, budget and program in the given language.
 */
export async function finishOnboarding({
  payload,
  user,
  locale,
  input,
}: {
  payload: Payload
  user: User
  locale: Locale
  input: OnboardingInput
}): Promise<OnboardingResult> {
  let weddingId: number
  try {
    if (input.weddingId) {
      if (!(await canAccessWedding(payload, user, input.weddingId))) return { ok: false, error: 'noAccess' }
      weddingId = Number(input.weddingId)
    } else {
      if (!canCreateWedding(user)) return { ok: false, error: 'cannotCreate' }
      const isAgency = user.role === 'agency_planner'
      const created = await payload.create({
        collection: 'weddings',
        data: {
          title: input.title,
          slug: '',
          owner: user.id,
          mode: isAgency ? 'agency' : 'couple',
          agencyName: isAgency ? user.agencyName : undefined,
          coupleUsers: isAgency ? [] : [user.id],
          teamUsers: isAgency ? [user.id] : [],
        },
        overrideAccess: true,
      })
      weddingId = created.id
    }

    const current = await payload.findByID({ collection: 'weddings', id: weddingId, depth: 0, overrideAccess: true })
    const coupleUsers = new Set(relIds(current.coupleUsers))
    const teamUsers = new Set(relIds(current.teamUsers))
    // People with an account join right away; the rest get an invite, and the
    // planner picks up its link on the Team page.
    const contacts = [
      { name: input.partnerName, email: input.partnerEmail, role: 'couple', members: coupleUsers },
      { name: input.coordinatorName, email: input.coordinatorEmail, role: 'coordinator', members: teamUsers },
    ] as const
    for (const { name, email, role, members } of contacts) {
      if (!email) continue
      const existing = await findUserId(payload, email)
      if (existing) members.add(existing)
      else await createInvite(payload, { weddingId, name: name || email.split('@')[0], email, role, invitedBy: user.id })
    }

    const weddingDate = input.weddingDate ? new Date(input.weddingDate).toISOString() : null
    await payload.update({
      collection: 'weddings',
      id: weddingId,
      data: {
        title: input.title,
        weddingDate,
        city: input.city || null,
        estimatedGuests: input.estimatedGuests ?? null,
        currency: input.currency,
        selectedPriorities: input.priorities,
        coupleUsers: [...coupleUsers],
        teamUsers: [...teamUsers],
        onboardingCompleted: true,
      },
      overrideAccess: true,
    })

    await seedWeddingBudget({ payload, weddingId, funding: input.funding, targets: input.targets, locale })
    await seedWeddingTasks({ payload, weddingId, weddingDate, priorities: input.priorities, locale })
    await seedWeddingTimeline({ payload, weddingId, priorities: input.priorities, locale })
  } catch (error) {
    console.error('Onboarding failed', error)
    return { ok: false, error: 'generic' }
  }
  return { ok: true, weddingId }
}

/** Makes the wedding the active workspace for this browser. */
export async function rememberActiveWedding(weddingId: number) {
  ;(await cookies()).set(ACTIVE_WEDDING_COOKIE, String(weddingId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 180,
  })
}
