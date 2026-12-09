import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'

import { eyebrowCls } from '@/components/ui/styles'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { getPublicWedding } from '@/lib/cache/publicData'

import { VenueIntake } from '../VenueIntakeForm'

const getWedding = getPublicWedding

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const [wedding, t] = await Promise.all([getWedding((await params).slug), getTranslations('VenueIntake')])
  return {
    title: wedding ? t('metaTitle', { title: wedding.title }) : t('metaTitleFallback'),
    robots: { index: false },
  }
}

export default async function SubmitVenuePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const [wedding, t, locale] = await Promise.all([getWedding(slug), getTranslations('VenueIntake'), getLocale()])
  if (!wedding) notFound()

  const date = wedding.weddingDate
    ? new Date(wedding.weddingDate).toLocaleDateString(INTL_LOCALE[locale as Locale], { day: 'numeric', month: 'long', year: 'numeric' })
    : null

  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6 sm:pt-16">
      <header className="text-center">
        <p className={eyebrowCls}>{t('eyebrow')}</p>
        <h1 className="mt-5 font-serif text-4xl leading-tight font-medium text-balance sm:text-6xl">{wedding.title}</h1>
        <p className="mt-3 text-sm tracking-wide text-charcoal/75">
          {[date, wedding.city, wedding.estimatedGuests ? t('guestsApprox', { count: wedding.estimatedGuests }) : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <div className="mx-auto my-7 h-px w-16 bg-gold" />
        <p className="mx-auto max-w-xl font-serif text-xl leading-relaxed text-charcoal/75">
          {t('intro')}
        </p>
      </header>
      <div className="mt-14">
        <VenueIntake slug={slug} />
      </div>
    </div>
  )
}
