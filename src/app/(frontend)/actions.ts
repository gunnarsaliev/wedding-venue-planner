'use server'

import config from '@payload-config'
import { logout } from '@payloadcms/next/auth'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'

import { ACTIVE_WEDDING_COOKIE, getCurrentUser, resolveActiveWedding } from '@/lib/session'

export async function logoutAction() {
  await logout({ config })
  ;(await cookies()).delete(ACTIVE_WEDDING_COOKIE)
  redirect('/')
}

/** Remember which client wedding an agency planner is working on. */
export async function selectWeddingAction(formData: FormData) {
  const user = await getCurrentUser()
  if (!user) redirect('/admin/login?redirect=%2Fdashboard')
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
  redirect('/dashboard')
}
