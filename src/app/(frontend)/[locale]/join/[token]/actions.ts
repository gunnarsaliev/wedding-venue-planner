'use server'

import config from '@payload-config'
import { login, logout } from '@payloadcms/next/auth'
import { getLocale, getTranslations } from 'next-intl/server'
import { updateTag } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'

import { getPathname, loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { cacheTags } from '@/lib/cache/tags'
import { rememberActiveWedding } from '@/lib/onboarding/finishOnboarding'
import { getCurrentUser, getPayloadClient } from '@/lib/session'
import { acceptInvite, type JoinError } from '@/lib/team/service'

export type JoinState = { error?: string; fieldErrors?: { name?: string; password?: string }; name?: string }

async function finish(weddingId: number) {
  updateTag(cacheTags.weddings) // committed now: drop anything cached mid-transaction
  await rememberActiveWedding(weddingId)
}

/** Creates the invited person's account, signs them in and opens the wedding. */
export async function joinWithNewAccountAction(token: string, _prev: JoinState, formData: FormData): Promise<JoinState> {
  const [t, locale] = await Promise.all([getTranslations('Join'), getLocale()])
  const name = String(formData.get('name') ?? '').trim()
  const password = String(formData.get('password') ?? '')
  const fieldErrors = {
    ...(!z.string().min(2).max(120).safeParse(name).success && { name: t('errors.name') }),
    ...(!z.string().min(8).max(128).safeParse(password).success && { password: t('errors.password') }),
  }
  if (Object.keys(fieldErrors).length) return { fieldErrors, name }

  let failure: JoinError | 'generic' | null = null
  let joined = false
  try {
    const res = await acceptInvite(await getPayloadClient(), token, { name, password })
    if (res.ok) {
      joined = true
      await finish(res.weddingId)
      await login({ collection: 'users', config, email: res.email, password })
    } else failure = res.error
  } catch (error) {
    console.error('[join]', error)
    failure = 'generic'
  }
  // The account exists but signing in failed: let them sign in with the new password
  if (joined && failure) redirect(loginHref(locale, '/dashboard'))
  if (failure) return { error: t(`errors.${failure}`), name }
  return localeRedirect({ href: '/dashboard', locale })
}

/** Adds the wedding to the signed-in account. */
export async function joinAsCurrentUserAction(token: string): Promise<JoinState> {
  const [t, locale, user] = await Promise.all([getTranslations('Join'), getLocale(), getCurrentUser()])
  if (!user) redirect(loginHref(locale, `/join/${token}`))
  try {
    const res = await acceptInvite(await getPayloadClient(), token, { user })
    if (!res.ok) return { error: t(`errors.${res.error}`) }
    await finish(res.weddingId)
  } catch (error) {
    console.error('[join]', error)
    return { error: t('errors.generic') }
  }
  return localeRedirect({ href: '/dashboard', locale })
}

/** Signs out of the wrong account and comes back to the invite. */
export async function switchAccountAction(token: string): Promise<void> {
  await logout({ config })
  redirect(getPathname({ href: `/join/${encodeURIComponent(token)}`, locale: await getLocale() }))
}
