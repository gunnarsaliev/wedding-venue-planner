import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'

import { eyebrowCls } from '@/components/ui/styles'
import { redirect } from '@/i18n/navigation'
import { isLocale } from '@/i18n/locales'
import { pageMetadata } from '@/lib/seo'
import { getCurrentUser } from '@/lib/session'

import { RegisterForm } from './RegisterForm'

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const [t, meta] = await Promise.all([getTranslations({ locale, namespace: 'Register' }), getTranslations({ locale, namespace: 'Metadata' })])
  return pageMetadata({ title: t('metaTitle'), description: meta('description'), href: '/register', locale })
}

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  if (await getCurrentUser()) redirect({ href: '/dashboard', locale: await getLocale() })
  const [{ type }, t] = await Promise.all([searchParams, getTranslations('Register')])

  return (
    <div className="mx-auto max-w-2xl px-4 pt-10 sm:px-6 sm:pt-16">
      <header className="text-center">
        <p className={eyebrowCls}>{t('eyebrow')}</p>
        <h1 className="mt-5 font-serif text-4xl font-medium sm:text-5xl">{t('title')}</h1>
        <div className="mx-auto my-7 h-px w-16 bg-gold" />
        <p className="mx-auto max-w-md font-serif text-lg text-charcoal/70">{t('intro')}</p>
      </header>
      <div className="mt-10 border border-linen bg-paper p-5 shadow-[0_8px_24px_-18px_rgb(35_33_32/0.25)] sm:mt-12 sm:p-10">
        <RegisterForm initialType={type === 'agency' || type === 'couple' ? type : undefined} />
      </div>
    </div>
  )
}
