import { getTranslations } from 'next-intl/server'

import { Reveal } from '@/components/motion'
import { cardCls, eyebrowCls } from '@/components/ui/styles'
import { Link } from '@/i18n/navigation'
import { summarizeFinances } from '@/lib/finance'
import type { BudgetItem, Wedding } from '@/payload-types'

import { BudgetManager, type BudgetRow } from './BudgetManager'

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
  const t = await getTranslations('Dashboard')
  const fin = summarizeFinances(budget)

  return (
    <Reveal as="section" aria-labelledby={showTitle ? 'fin-heading' : undefined} className={`${showTitle ? `${cardCls} p-4 sm:p-8` : 'mx-auto max-w-3xl'} ${className}`}>
      {showTitle && (
        <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className={eyebrowCls}>{t('financialOverview')}</p>
            <h3 id="fin-heading" className="mt-1 text-2xl font-medium">
              {t('fundingVsExpenses')}
            </h3>
          </div>
          <Link href="/dashboard/finance" className="min-h-11 content-center text-sm font-medium underline underline-offset-4">
            {t('manageEntries')}
          </Link>
        </div>
      )}
      <BudgetManager
          weddingId={wedding.id}
          currency={wedding.currency || 'EUR'}
          totals={{ pledged: fin.totalPledged, committed: fin.totalCommitted, paid: fin.paidToDate }}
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
    </Reveal>
  )
}
