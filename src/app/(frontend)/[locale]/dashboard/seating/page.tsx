import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { Reveal } from '@/components/motion'
import { cardCls, eyebrowCls } from '@/components/ui/styles'
import type { Locale } from '@/i18n/locales'
import { Link, loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { loadSeating } from '@/lib/seating/service'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'

import { SeatingPlanner } from './SeatingPlanner'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Seating')
  return { title: t('metaTitle'), robots: { index: false } }
}

export default async function SeatingPage() {
  const [locale, t] = await Promise.all([getLocale() as Promise<Locale>, getTranslations('Seating')])
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/dashboard/seating'))
  const wedding = await resolveActiveWedding(user)
  if (!wedding) return localeRedirect({ href: '/dashboard', locale })

  const back = (
    <Link href="/dashboard/guests" className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold">
      {t('back')}
    </Link>
  )

  if (user.role === 'vendor') {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6 sm:pt-10">
        {back}
        <p className={`${cardCls} mt-4 px-6 py-10 text-center text-charcoal/75`}>{t('vendorBlocked')}</p>
      </div>
    )
  }

  const payload = await getPayloadClient()
  const data = await loadSeating(payload, wedding.id, { user, overrideAccess: false })

  return (
    <div className="mx-auto max-w-[96rem] px-4 pt-6 sm:px-6 sm:pt-10">
      {back}
      <Reveal immediate className="mt-2 border-b border-linen pb-5">
        <p className={eyebrowCls}>{wedding.title}</p>
        <h1 className="mt-1 font-serif text-4xl font-medium sm:text-5xl">{t('heading')}</h1>
      </Reveal>
      <SeatingPlanner weddingId={wedding.id} initialTables={data.tables} initialGuests={data.guests} initialRules={data.rules} />
    </div>
  )
}
