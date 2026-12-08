'use server'

import config from '@payload-config'
import { login } from '@payloadcms/next/auth'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { getPayloadClient } from '@/lib/session'

const schema = z.object({
  accountType: z.enum(['couple', 'agency'], { error: 'Please choose how you’ll use Vows & Venues' }),
  name: z.string().trim().min(2, 'Please enter your name').max(120),
  email: z.email('Please enter a valid email address').trim().toLowerCase(),
  password: z.string().min(8, 'Use at least 8 characters').max(128),
  agencyName: z.string().trim().max(160).optional(),
  weddingTitle: z.string().trim().max(160).optional(),
})

export type RegisterState = {
  error?: string
  fieldErrors?: Partial<Record<string, string[]>>
  values?: Record<string, string>
}

export async function registerAction(_prev: RegisterState, formData: FormData): Promise<RegisterState> {
  const values = Object.fromEntries(
    [...formData.entries()].filter(([k, v]) => typeof v === 'string' && !k.startsWith('$ACTION')),
  ) as Record<string, string>
  const safeValues = { ...values, password: '' }

  const parsed = schema.safeParse(values)
  if (!parsed.success) {
    return { fieldErrors: z.flattenError(parsed.error).fieldErrors, values: safeValues }
  }
  const data = parsed.data
  if (data.accountType === 'agency' && !data.agencyName) {
    return { fieldErrors: { agencyName: ['Please enter your agency name'] }, values: safeValues }
  }

  const payload = await getPayloadClient()
  const existing = await payload.count({ collection: 'users', where: { email: { equals: data.email } }, overrideAccess: true })
  if (existing.totalDocs > 0) {
    return { fieldErrors: { email: ['An account with this email already exists. Please sign in instead.'] }, values: safeValues }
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
          title: data.weddingTitle || `${data.name.split(' ')[0]}'s Wedding`,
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
    return { error: 'We couldn’t create your account just now. Please try again.', values: safeValues }
  }

  redirect(data.accountType === 'couple' ? '/onboarding' : '/dashboard')
}
