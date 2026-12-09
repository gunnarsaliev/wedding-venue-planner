'use server'

import { randomBytes } from 'crypto'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { Payload } from 'payload'
import { z } from 'zod'

import { canAccessWedding } from '@/access/workspaceAccess'
import {
  CURRENCIES,
  EXPENSE_CATEGORIES,
  ONBOARDING_FUNDING_SOURCES,
  PRIORITIES,
  type ExpenseCategory,
} from '@/lib/constants'
import { relIds } from '@/lib/relation'
import { seedWeddingBudget, seedWeddingTasks, seedWeddingTimeline } from '@/lib/seedWeddingData'
import { ACTIVE_WEDDING_COOKIE, getCurrentUser, getPayloadClient } from '@/lib/session'

const money = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? Number(v.replace(/[,\s]/g, '')) : 0))
  .pipe(z.number({ error: 'Please enter a number' }).min(0, 'Must be 0 or more').max(100_000_000))

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .optional()
  .refine((v) => !v || z.email().safeParse(v).success, { message: 'Please enter a valid email' })

const schema = z.object({
  weddingId: z.string().optional(),
  title: z.string().trim().min(2, 'Please name your wedding').max(160),
  weddingDate: z
    .string()
    .optional()
    .refine((v) => !v || !Number.isNaN(Date.parse(v)), { message: 'Please choose a valid date' }),
  city: z.string().trim().max(120).optional(),
  estimatedGuests: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v) : undefined))
    .pipe(z.number({ error: 'Please enter a number' }).int('Whole numbers only').min(0).max(5000).optional()),
  currency: z.enum(CURRENCIES).default('EUR'),
  partnerName: z.string().trim().max(120).optional(),
  partnerEmail: optionalEmail,
  coordinatorName: z.string().trim().max(120).optional(),
  coordinatorEmail: optionalEmail,
})

export type OnboardingState = {
  error?: string
  fieldErrors?: Partial<Record<string, string[]>>
}

/** Links an existing account by email, or creates one the person can claim via "Forgot password". */
async function findOrInviteUser(
  payload: Payload,
  { name, email, role }: { name?: string; email: string; role: 'couple' | 'coordinator' },
): Promise<number> {
  const found = await payload.find({
    collection: 'users',
    where: { email: { equals: email } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
  })
  if (found.docs[0]) return found.docs[0].id
  const user = await payload.create({
    collection: 'users',
    data: {
      email,
      name: name || email.split('@')[0],
      role,
      password: randomBytes(24).toString('base64url'),
    },
    overrideAccess: true,
  })
  return user.id
}

export async function completeOnboardingAction(
  _prev: OnboardingState,
  formData: FormData,
): Promise<OnboardingState> {
  const user = await getCurrentUser()
  if (!user) redirect('/admin/login?redirect=%2Fonboarding')

  const raw = Object.fromEntries(
    [...formData.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION')),
  ) as Record<string, string>
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    return {
      error: 'A few answers need another look.',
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
    else fieldErrors[`funding_${key}`] = [r.error.issues[0]?.message ?? 'Invalid amount']
  }
  const targets: Partial<Record<ExpenseCategory, number>> = {}
  EXPENSE_CATEGORIES.forEach((category, i) => {
    const r = money.safeParse(raw[`target_${i}`])
    if (r.success) targets[category] = r.data
    else fieldErrors[`target_${i}`] = [r.error.issues[0]?.message ?? 'Invalid amount']
  })
  if (Object.keys(fieldErrors).length) {
    return { error: 'Please check the funding amounts.', fieldErrors }
  }

  const validPriorities = new Set<string>(PRIORITIES.map((p) => p.value))
  const priorities = formData
    .getAll('priorities')
    .map(String)
    .filter((p) => validPriorities.has(p)) as (typeof PRIORITIES)[number]['value'][]

  const payload = await getPayloadClient()
  let weddingId: number

  try {
    if (input.weddingId) {
      if (!(await canAccessWedding(payload, user, input.weddingId))) {
        return { error: 'You don’t have access to this wedding.' }
      }
      weddingId = Number(input.weddingId)
    } else {
      if (!['agency_planner', 'couple', 'super_admin'].includes(user.role)) {
        return { error: 'Your account can’t create new weddings.' }
      }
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

    if (input.partnerEmail) {
      coupleUsers.add(await findOrInviteUser(payload, { name: input.partnerName, email: input.partnerEmail, role: 'couple' }))
    }
    if (input.coordinatorEmail) {
      teamUsers.add(
        await findOrInviteUser(payload, { name: input.coordinatorName, email: input.coordinatorEmail, role: 'coordinator' }),
      )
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
        selectedPriorities: priorities,
        coupleUsers: [...coupleUsers],
        teamUsers: [...teamUsers],
        onboardingCompleted: true,
      },
      overrideAccess: true,
    })

    await seedWeddingBudget({ payload, weddingId, funding, targets })
    await seedWeddingTasks({ payload, weddingId, weddingDate, priorities })
    await seedWeddingTimeline({ payload, weddingId, priorities })
  } catch (error) {
    console.error('Onboarding failed', error)
    return { error: 'We couldn’t finish setting up your wedding. Please try again.' }
  }

  ;(await cookies()).set(ACTIVE_WEDDING_COOKIE, String(weddingId), {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 180,
  })
  redirect('/dashboard')
}
