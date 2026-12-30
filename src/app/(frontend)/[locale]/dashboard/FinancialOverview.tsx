import { getLocale, getTranslations } from 'next-intl/server'

import { AnimatedNumber, ProgressBar, Reveal } from '@/components/motion'
import { BudgetGauge } from '@/components/ui/BudgetGauge'
import { Icon, type IconName } from '@/components/ui/Icon'
import { cardCls, eyebrowCls } from '@/components/ui/styles'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { optionLabel } from '@/i18n/options'
import { EXPENSE_CATEGORIES, ONBOARDING_FUNDING_SOURCES } from '@/lib/constants'
import { formatMoney, summarizeFinances } from '@/lib/finance'
import type { BudgetItem, Wedding } from '@/payload-types'

import { BudgetManager, type BudgetRow } from './BudgetManager'

const CATEGORY_ICON: Record<(typeof EXPENSE_CATEGORIES)[number], IconName> = {
  'Venue, Catering & Rooms': 'buildings',
  'Photo, Video & DJ': 'camera',
  'Attire, Rings & Beauty': 'dress',
  Honeymoon: 'airplane',
  'Drinks & Wedding Cake': 'cake',
  'Flowers, Decor & Stationery': 'flower',
  'Ceremonies & Transport': 'car',
  'Entertainment, Games & Favors': 'music',
  'Legal, Fees & Contingencies': 'scales',
  'Pre-Wedding & Thank-You Events': 'champagne',
}

/** Funding against expenses, with the entry list. Callers must keep it from vendors. */
export async function FinancialOverview({
  wedding,
  budget,
  className = '',
  showTitle = true,
}: {
  wedding: Wedding
  budget: BudgetItem[]
  className?: string
  showTitle?: boolean
}) {
  const [t, tOpt, locale] = await Promise.all([getTranslations('Dashboard'), getTranslations('Options'), getLocale() as Promise<Locale>])
  const currency = wedding.currency || 'EUR'
  const money = (n: number) => formatMoney(n, currency, INTL_LOCALE[locale])
  const fin = summarizeFinances(budget)
  const spent = EXPENSE_CATEGORIES.filter((c) => fin.byCategory[c].committed > 0)

  return (
    <Reveal as="section" aria-labelledby={showTitle ? 'fin-heading' : undefined} className={`${cardCls} p-5 sm:p-8 ${className}`}>
      {showTitle && (
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className={eyebrowCls}>{t('financialOverview')}</p>
          <h3 id="fin-heading" className="mt-1 font-serif text-3xl font-medium">
            {t('fundingVsExpenses')}
          </h3>
        </div>
        <a href="#budget-entries" className="min-h-11 content-center text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold">
          {t('manageEntries')}
        </a>
      </div>
      )}

      <div className="mt-6 rounded-3xl bg-mist px-4 pt-6 pb-4">
        <BudgetGauge
          fraction={fin.totalPledged ? fin.totalCommitted / fin.totalPledged : fin.totalCommitted > 0 ? 1 : 0}
          value={money(Math.abs(fin.netSurplus))}
          caption={fin.netSurplus >= 0 ? t('leftToSpend') : t('overBudget')}
          label={t('gaugeLabel', { committed: money(fin.totalCommitted), pledged: money(fin.totalPledged) })}
        />
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {(
            [
              [t('totalPledged'), fin.totalPledged],
              [t('committed'), fin.totalCommitted],
              [t('paidToDate'), fin.paidToDate],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="flex flex-col">
              <dt className="order-last text-xs text-charcoal/65">{label}</dt>
              <dd className="text-base font-semibold tabular-nums">
                <AnimatedNumber value={value} currency={currency} />
              </dd>
            </div>
          ))}
        </dl>
      </div>

          <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h4 className="text-sm font-medium">{t('pledgedByContributor')}</h4>
          <ul className="mt-4 space-y-3">
            {ONBOARDING_FUNDING_SOURCES.map(({ source }) => {
              const v = fin.pledgedBySource[source] ?? 0
              const pct = fin.totalPledged ? (v / fin.totalPledged) * 100 : 0
              return (
                <li key={source}>
                  <div className="flex justify-between text-sm">
                    <span>{optionLabel(tOpt, 'fundingSource', source)}</span>
                    <span className="tabular-nums">{money(v)}</span>
                  </div>
                  <ProgressBar value={pct} className="mt-1 h-1.5 bg-linen" label={t('shareOfFunding', { source: optionLabel(tOpt, 'fundingSource', source) })} />
                </li>
              )
            })}
            {(() => {
              const other = fin.totalPledged - ONBOARDING_FUNDING_SOURCES.reduce((s, { source }) => s + (fin.pledgedBySource[source] ?? 0), 0)
              return other > 0 ? (
                <li className="flex justify-between text-sm text-charcoal/75">
                  <span>{t('otherContributors')}</span>
                  <span className="tabular-nums">{money(other)}</span>
                </li>
              ) : null
            })()}
          </ul>
        </div>
        <div>
              <h4 className="text-sm font-medium">{t('expensesByCategory')}</h4>
              {spent.length === 0 ? (
                <p className="mt-4 text-sm text-charcoal/65">{t('noCategorySpend')}</p>
              ) : (
                <ul className="mt-4 space-y-4">
                  {spent.map((c) => {
                    const row = fin.byCategory[c]
                    const pct = row.committed ? Math.round((row.paid / row.committed) * 100) : 0
                    const name = optionLabel(tOpt, 'expenseCategory', c)
                    return (
                      <li key={c} className="flex items-center gap-4">
                        <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-mist text-2xl">
                          <Icon name={CATEGORY_ICON[c]} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="flex justify-between gap-3">
                            <span className="truncate font-medium">{name}</span>
                            <span className="text-sm tabular-nums">{pct}%</span>
                          </p>
                          <ProgressBar value={pct} className="mt-1.5 h-2 rounded-full bg-linen" barClassName="bg-brand rounded-full" label={name} />
                          <p className="mt-1 text-xs text-charcoal/65 tabular-nums">
                            {money(row.paid)} / {money(row.committed)}
                          </p>
                        </div>
                      </li>
                    )
                  })}
                </ul>
              )}
            </div>
      </div>

      <div id="budget-entries">
        <BudgetManager
          weddingId={wedding.id}
          currency={currency}
          entries={budget.map(
            (b): BudgetRow => ({
              id: b.id,
              entryType: b.entryType === 'fund' ? 'fund' : 'expense',
              title: b.title,
              category: b.category ?? null,
              estimatedCost: b.estimatedCost ?? null,
              actualCost: b.actualCost ?? null,
              paidAmount: b.paidAmount ?? null,
              remainingBalance: b.remainingBalance ?? null,
              paymentStatus: b.paymentStatus ?? null,
              dueDate: b.dueDate ?? null,
              fundingSource: b.fundingSource ?? null,
              fundingStatus: b.fundingStatus ?? null,
              pledgedAmount: b.pledgedAmount ?? null,
              receivedAmount: b.receivedAmount ?? null,
              notes: b.notes ?? null,
            }),
          )}
        />
      </div>
    </Reveal>
  )
}
