import type { BudgetItem } from '@/payload-types'

import { EXPENSE_CATEGORIES, FUNDING_SOURCES } from './constants'

export type FinanceSummary = {
  totalPledged: number
  totalReceived: number
  pledgedBySource: Record<string, number>
  totalCommitted: number
  totalEstimated: number
  paidToDate: number
  remainingBalance: number
  netSurplus: number
  byCategory: Record<string, { committed: number; paid: number; remaining: number }>
}

const n = (v: number | null | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)

export function summarizeFinances(items: BudgetItem[]): FinanceSummary {
  const pledgedBySource: Record<string, number> = Object.fromEntries(FUNDING_SOURCES.map((s) => [s, 0]))
  const byCategory: FinanceSummary['byCategory'] = Object.fromEntries(
    EXPENSE_CATEGORIES.map((c) => [c, { committed: 0, paid: 0, remaining: 0 }]),
  )

  let totalPledged = 0
  let totalReceived = 0
  let totalCommitted = 0
  let totalEstimated = 0
  let paidToDate = 0
  let remainingBalance = 0

  for (const item of items) {
    if (item.entryType === 'fund') {
      const pledged = n(item.pledgedAmount)
      totalPledged += pledged
      totalReceived += n(item.receivedAmount)
      const source = item.fundingSource || 'Other'
      pledgedBySource[source] = (pledgedBySource[source] ?? 0) + pledged
      continue
    }
    const committed = n(item.actualCost) > 0 ? n(item.actualCost) : n(item.estimatedCost)
    const paid = n(item.paidAmount)
    const remaining = committed - paid
    totalCommitted += committed
    totalEstimated += n(item.estimatedCost)
    paidToDate += paid
    remainingBalance += remaining
    const cat = item.category || 'Legal, Fees & Contingencies'
    byCategory[cat] ??= { committed: 0, paid: 0, remaining: 0 }
    byCategory[cat].committed += committed
    byCategory[cat].paid += paid
    byCategory[cat].remaining += remaining
  }

  return {
    totalPledged,
    totalReceived,
    pledgedBySource,
    totalCommitted,
    totalEstimated,
    paidToDate,
    remainingBalance,
    netSurplus: totalPledged - totalCommitted,
    byCategory,
  }
}

/** `intlLocale` is a BCP 47 tag, e.g. INTL_LOCALE[locale] ('en-GB', 'bg-BG'). */
export function formatMoney(amount: number, currency: string | null | undefined = 'EUR', intlLocale = 'en-GB'): string {
  return new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency: currency || 'EUR',
    maximumFractionDigits: 0,
  }).format(amount)
}
