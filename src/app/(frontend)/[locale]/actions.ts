'use server'

import config from '@payload-config'
import { logout } from '@payloadcms/next/auth'
import { cookies } from 'next/headers'
import { getLocale } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { ACTIVE_WEDDING_COOKIE, getCurrentUser, resolveActiveWedding } from '@/lib/session'

export async function logoutAction() {
  await logout({ config })
  ;(await cookies()).delete(ACTIVE_WEDDING_COOKIE)
  localeRedirect({ href: '/', locale: await getLocale() })
}

/** Remember which client wedding an agency planner is working on. */
export async function selectWeddingAction(formData: FormData) {
  const locale = await getLocale()
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/dashboard'))
  const wedding = await resolveActiveWedding(user, String(formData.get('weddingId') ?? ''))
  if (wedding) {
    ;(await cookies()).set(ACTIVE_WEDDING_COOKIE, String(wedding.id), {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 180,
    })
  }
  // Stay in the same workspace section (e.g. the checklist), now for the chosen wedding.
  const returnTo = String(formData.get('returnTo') ?? '')
  localeRedirect({ href: /^\/dashboard(\/[a-z-]+)?$/.test(returnTo) ? returnTo : '/dashboard', locale })
}
