import { getLocale, getTranslations } from 'next-intl/server'

import { AnimatedNumber, ProgressBar, Reveal } from '@/components/motion'
import { cardCls, eyebrowCls } from '@/components/ui/styles'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { optionLabel } from '@/i18n/options'
import { EXPENSE_CATEGORIES, ONBOARDING_FUNDING_SOURCES } from '@/lib/constants'
import { formatMoney, summarizeFinances } from '@/lib/finance'
import type { BudgetItem, Wedding } from '@/payload-types'

import { BudgetManager, type BudgetRow } from './BudgetManager'

/** Funding against expenses, with the entry list. Callers must keep it from vendors. */
export async function FinancialOverview({
  wedding,
  budget,
  className = '',
  headingAs: Heading = 'h3',
}: {
  wedding: Wedding
  budget: BudgetItem[]
  className?: string
  headingAs?: 'h1' | 'h3'
}) {
  const [t, tOpt, locale] = await Promise.all([getTranslations('Dashboard'), getTranslations('Options'), getLocale() as Promise<Locale>])
  const currency = wedding.currency || 'EUR'
  const money = (n: number) => formatMoney(n, currency, INTL_LOCALE[locale])
  const fin = summarizeFinances(budget)

  return (
    <Reveal as="section" aria-labelledby="fin-heading" className={`${cardCls} p-5 sm:p-8 ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className={eyebrowCls}>{t('financialOverview')}</p>
          <Heading id="fin-heading" className="mt-1 font-serif text-3xl font-medium">
            {t('fundingVsExpenses')}
          </Heading>
        </div>
        <a href="#budget-entries" className="min-h-11 content-center text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold">
          {t('manageEntries')}
        </a>
      </div>

      <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden border border-linen bg-linen md:grid-cols-5">
        {(
          [
            [t('totalPledged'), fin.totalPledged, ''],
            [t('committed'), fin.totalCommitted, ''],
            [t('paidToDate'), fin.paidToDate, ''],
            [t('remaining'), fin.remainingBalance, ''],
            [fin.netSurplus >= 0 ? t('netSurplus') : t('fundingGap'), Math.abs(fin.netSurplus), fin.netSurplus >= 0 ? 'text-sage' : 'text-red-800'],
          ] as const
        ).map(([label, value, tone]) => (
          <div key={label} className="bg-paper px-4 py-4 transition-colors duration-300 last:col-span-2 hover:bg-white sm:px-5 sm:py-5 md:last:col-span-1">
            <dt className="text-[11px] tracking-[0.2em] text-charcoal/75 uppercase">{label}</dt>
            <dd className={`mt-1 font-serif text-xl font-medium sm:text-2xl ${tone}`}>
              <AnimatedNumber value={value} currency={currency} />
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1.4fr]">
        <div>
          <h4 className="text-xs font-medium tracking-[0.15em] uppercase">{t('pledgedByContributor')}</h4>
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
                  <ProgressBar value={pct} className="mt-1 h-1.5 bg-linen" barClassName="bg-gold" label={t('shareOfFunding', { source: optionLabel(tOpt, 'fundingSource', source) })} />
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
          <h4 className="text-xs font-medium tracking-[0.15em] uppercase">{t('expensesByCategory')}</h4>
          <table className="mt-4 w-full text-sm">
            <thead className="sr-only">
              <tr>
                <th>{t('category')}</th>
                <th>{t('committedShort')}</th>
                <th>{t('paid')}</th>
              </tr>
            </thead>
            <tbody>
              {EXPENSE_CATEGORIES.map((c) => {
                const row = fin.byCategory[c]
                return (
                  <tr key={c} className="border-b border-linen transition-colors last:border-0 hover:bg-ivory">
                    <td className="py-2 pr-2">{optionLabel(tOpt, 'expenseCategory', c)}</td>
                    <td className="py-2 text-right tabular-nums">
                      {money(row.committed)}
                      <span className="block text-xs text-charcoal/75 sm:hidden">{t('paidAmount', { amount: money(row.paid) })}</span>
                    </td>
                    <td className="hidden py-2 pl-4 text-right text-charcoal/75 tabular-nums sm:table-cell">{t('paidAmount', { amount: money(row.paid) })}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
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
