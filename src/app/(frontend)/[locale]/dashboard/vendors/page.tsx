import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import NextLink from 'next/link'
import { redirect } from 'next/navigation'

import { Stagger, StaggerItem } from '@/components/motion'
import { PageShell } from '@/components/ui/Hero'
import { Icon, type IconName } from '@/components/ui/Icon'
import { btnSecondary, cardCls } from '@/components/ui/styles'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { formatMoney } from '@/lib/finance'
import { relId } from '@/lib/relation'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'
import { toDay, todayDay } from '@/lib/tasks/logic'
import type { BudgetItem, Vendor } from '@/payload-types'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Vendors')
  return { title: t('metaTitle'), robots: { index: false } }
}

const ICON_BY_CATEGORY: Partial<Record<NonNullable<Vendor['category']>, IconName>> = {
  Photographer: 'camera',
  Videographer: 'camera',
  'DJ / Band': 'music',
  Florist: 'flower',
  Decorator: 'flowerLotus',
  'Cake / Baker': 'cake',
}

const BOOKED = ['Contract Signed', 'Paid in Full']

const TONES = {
  lime: { dot: 'bg-lime', glow: 'rgb(205 234 90 / 0.28)' },
  amber: { dot: 'bg-amber', glow: 'rgb(242 191 107 / 0.3)' },
  berry: { dot: 'bg-berry', glow: 'rgb(214 63 174 / 0.2)' },
  grey: { dot: 'bg-charcoal/30', glow: 'rgb(23 19 20 / 0.05)' },
}

const amounts = (item: BudgetItem | undefined) =>
  item ? { total: (item.actualCost ?? 0) > 0 ? item.actualCost! : (item.estimatedCost ?? 0), paid: item.paidAmount ?? 0 } : null

export default async function VendorsPage() {
  const [locale, t] = await Promise.all([getLocale() as Promise<Locale>, getTranslations('Vendors')])
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/dashboard/vendors'))
  const wedding = await resolveActiveWedding(user)
  if (!wedding) return localeRedirect({ href: '/dashboard', locale })
  const person = { name: user.name, city: wedding.city }

  if (user.role === 'vendor') {
    return (
      <PageShell person={person} title={t('metaTitle')}>
        <p className={`${cardCls} px-6 py-10 text-center text-charcoal/75`}>{t('vendorBlocked')}</p>
      </PageShell>
    )
  }

  const payload = await getPayloadClient()
  const asUser = { where: { wedding: { equals: wedding.id } }, user, overrideAccess: false as const, depth: 0, pagination: false as const, limit: 500 }
  const [vendors, budget] = await Promise.all([
    payload.find({ collection: 'vendors', sort: 'businessName', ...asUser }),
    payload.find({ collection: 'budget-items', ...asUser }),
  ])
  const items = new Map(budget.docs.map((b) => [b.id, b]))
  const money = (n: number) => formatMoney(n, wedding.currency, INTL_LOCALE[locale])
  const today = todayDay()

  const cards = vendors.docs.map((v) => {
    const item = items.get(relId(v.linkedBudgetItem) ?? 0)
    const sum = amounts(item)
    const due = toDay(item?.dueDate)
    const owing = sum ? sum.total - sum.paid > 0 : false
    const status = v.status ?? 'Researching'
    const [tone, label] =
      status === 'Paid in Full'
        ? (['lime', t('paid')] as const)
        : owing && due && due < today
          ? (['berry', t('overdue')] as const)
          : owing && due
            ? (['amber', t('due', { date: new Date(due).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'short', timeZone: 'UTC' }) })] as const)
            : status === 'Contract Signed'
              ? (['lime', t('booked')] as const)
              : (['grey', t(`status.${status}`)] as const)
    return { id: v.id, name: v.businessName, icon: ICON_BY_CATEGORY[v.category!] ?? ('briefcase' as IconName), sum, tone, label, booked: BOOKED.includes(status) ? (sum?.total ?? 0) : 0 }
  })

  return (
    <PageShell person={person} title={t('metaTitle')} subtitle={t('summary', { count: cards.length, booked: money(cards.reduce((n, c) => n + c.booked, 0)) })}>
      {cards.length === 0 ? (
        <p className={`${cardCls} px-6 py-10 text-center text-charcoal/75`}>{t('empty')}</p>
      ) : (
        <Stagger as="ul" immediate className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {cards.map((c) => (
            <StaggerItem as="li" key={c.id} className={`${cardCls} flex flex-col p-4 sm:p-5`}>
              <div className="-m-4 flex flex-1 flex-col rounded-3xl p-4 sm:-m-5 sm:p-5" style={{ backgroundImage: `radial-gradient(90% 70% at 100% 45%, ${TONES[c.tone].glow}, transparent)` }}>
                <span aria-hidden="true" className="flex size-14 items-center justify-center rounded-2xl bg-mist text-3xl">
                  <Icon name={c.icon} />
                </span>
                <h2 className="mt-4 text-lg leading-snug font-medium break-words">{c.name}</h2>
                <p className="mt-1 text-sm text-charcoal/65 tabular-nums">{c.sum ? `${money(c.sum.paid)} / ${money(c.sum.total)}` : t('noAmount')}</p>
                <p className="mt-2 flex items-center gap-1.5 text-sm text-charcoal/70">
                  <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${TONES[c.tone].dot}`} />
                  {c.label}
                </p>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      )}
      <div className="mt-6 flex justify-center">
        <NextLink href="/admin/collections/vendors" className={btnSecondary}>
          {t('manage')}
        </NextLink>
      </div>
    </PageShell>
  )
}
