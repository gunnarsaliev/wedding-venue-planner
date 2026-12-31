import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { PageShell } from '@/components/ui/Hero'
import { cardCls } from '@/components/ui/styles'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { formatMoney, summarizeFinances } from '@/lib/finance'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'

import { FinancialOverview } from '../FinancialOverview'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Finance')
  return { title: t('metaTitle'), robots: { index: false } }
}

export default async function FinancePage() {
  const [locale, t] = await Promise.all([getLocale() as Promise<Locale>, getTranslations('Finance')])
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/dashboard/finance'))
  const active = await resolveActiveWedding(user)
  if (!active) return localeRedirect({ href: '/dashboard', locale })

  if (user.role === 'vendor') {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6 sm:pt-10">
        <p className={`${cardCls} px-6 py-10 text-center text-charcoal/75`}>{t('vendorBlocked')}</p>
      </div>
    )
  }

  const payload = await getPayloadClient()
  const { docs } = await payload.find({
    collection: 'budget-items',
    where: { wedding: { equals: active.id } },
    user,
    overrideAccess: false,
    depth: 0,
    limit: 2000,
    pagination: false,
  })

  return (
    <PageShell person={{ name: user.name, city: active.city }} title={t('metaTitle')} subtitle={`${t('pledged', { amount: formatMoney(summarizeFinances(docs).totalPledged, active.currency, INTL_LOCALE[locale]) })} · ${active.title}`}>
      <FinancialOverview wedding={active} budget={docs} showTitle={false} />
    </PageShell>
  )
}
