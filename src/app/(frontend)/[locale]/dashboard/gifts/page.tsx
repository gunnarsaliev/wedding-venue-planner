import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { Reveal } from '@/components/motion'
import { cardCls, eyebrowCls } from '@/components/ui/styles'
import { DEFAULT_LOCALE, type Locale } from '@/i18n/locales'
import { Link, loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { loadCoupleGifts } from '@/lib/gifts/service'
import { siteUrl } from '@/lib/seo'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'

import { GiftManager } from './GiftManager'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Gifts')
  return { title: t('metaTitle'), robots: { index: false } }
}

export default async function GiftsPage() {
  const [locale, t] = await Promise.all([getLocale() as Promise<Locale>, getTranslations('Gifts')])
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/dashboard/gifts'))
  const active = await resolveActiveWedding(user)
  if (!active) return localeRedirect({ href: '/dashboard', locale })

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
  // Reading the wedding as the user confirms access before reservations are read
  const wedding = await payload.findByID({
    collection: 'weddings',
    id: active.id,
    depth: 0,
    select: { title: true, slug: true, currency: true, giftList: true },
    user,
    overrideAccess: false,
  })
  const gl = wedding.giftList ?? {}
  const settings = { enabled: Boolean(gl.enabled), surprise: gl.surprise !== false, note: gl.note ?? '', paymentDetails: gl.paymentDetails ?? '' }
  const { gifts, reservations } = await loadCoupleGifts(payload, wedding.id, { surprise: settings.surprise })
  const prefix = locale === DEFAULT_LOCALE ? '' : `/${locale}`
  const shareUrl = wedding.slug ? `${siteUrl()}${prefix}/rsvp/${wedding.slug}/gifts` : null

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
      {back}
      <Reveal immediate className="mt-2 border-b border-linen pb-5">
        <p className={eyebrowCls}>{wedding.title}</p>
        <h1 className="mt-1 font-serif text-4xl font-medium sm:text-5xl">{t('heading')}</h1>
        <p className="mt-2 max-w-2xl text-charcoal/75">{t('intro')}</p>
      </Reveal>
      <GiftManager
        weddingId={wedding.id}
        currency={wedding.currency ?? 'EUR'}
        shareUrl={shareUrl}
        initialGifts={gifts}
        initialReservations={reservations}
        initialSettings={settings}
      />
    </div>
  )
}
