'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useActionState, useMemo, useOptimistic, useState, useTransition } from 'react'
import { useFormStatus } from 'react-dom'
import { useLocale, useTranslations } from 'next-intl'

import { EASE_OUT } from '@/components/motion'
import { celebrate } from '@/components/motion/Celebration'
import { Modal } from '@/components/ui/Modal'
import { INTL_LOCALE } from '@/i18n/locales'
import { optionLabel, type OptionGroup } from '@/i18n/options'
import { btnPrimary, btnSecondary, inputCls, labelCls } from '@/components/ui/styles'
import { EXPENSE_CATEGORIES, FUNDING_SOURCES, FUNDING_STATUSES, PAYMENT_STATUSES } from '@/lib/constants'

import { deleteBudgetEntryAction, logBudgetEntryAction, settleBudgetEntryAction, type LogEntryState } from './actions'

export type BudgetRow = {
  id: number
  entryType: 'expense' | 'fund'
  title: string
  category: string | null
  estimatedCost: number | null
  actualCost: number | null
  paidAmount: number | null
  remainingBalance: number | null
  paymentStatus: string | null
  dueDate: string | null
  fundingSource: string | null
  fundingStatus: string | null
  pledgedAmount: number | null
  receivedAmount: number | null
  notes: string | null
}

type Tab = 'expense' | 'fund'
type Editing = { type: Tab; entry: BudgetRow | null } | null

const PAYMENT_TONE: Record<string, string> = {
  'Paid in Full': 'border-sage bg-sage text-ivory',
  'Partially Paid': 'border-gold/60 bg-gold-light/20 text-charcoal',
  'Deposit Paid': 'border-gold/60 bg-gold-light/20 text-charcoal',
  Unpaid: 'border-charcoal/30 text-charcoal/80',
}
const FUNDING_TONE: Record<string, string> = {
  'Received in Account': 'border-sage bg-sage text-ivory',
  'Partially Received': 'border-gold/60 bg-gold-light/20 text-charcoal',
  Pledged: 'border-charcoal/30 text-charcoal/80',
}

const committedOf = (e: BudgetRow) => ((e.actualCost ?? 0) > 0 ? e.actualCost! : (e.estimatedCost ?? 0))
/** Seeded contribution rows are titled "Contribution — <source>" (or "Принос — …"); the source already shows. */
const isSeededContribution = (e: BudgetRow) => /^(Contribution|Принос) — /.test(e.title)

const isEmptyExpense = (e: BudgetRow) => !e.estimatedCost && !e.actualCost && !e.paidAmount

/** Lists every expense and contribution with quick controls; add/edit happen in a modal. */
export function BudgetManager({ weddingId, currency, entries }: { weddingId: number; currency: string; entries: BudgetRow[] }) {
  const t = useTranslations('Budget')
  const tOpt = useTranslations('Options')
  const locale = useLocale()
  const [tab, setTab] = useState<Tab>('expense')
  const [hideEmpty, setHideEmpty] = useState(true)
  const [editing, setEditing] = useState<Editing>(null)
  const [error, setError] = useState<string | null>(null)
  const [pendingId, setPendingId] = useState<number | null>(null)
  const [, startTransition] = useTransition()
  const [list, removeOptimistic] = useOptimistic(entries, (state, id: number) => state.filter((e) => e.id !== id))

  const money = (n: number | null | undefined) =>
    new Intl.NumberFormat(INTL_LOCALE[locale], { style: 'currency', currency, maximumFractionDigits: 0 }).format(n ?? 0)

  const expenses = useMemo(
    () =>
      list
        .filter((e) => e.entryType === 'expense')
        .sort((a, b) => Number(isEmptyExpense(a)) - Number(isEmptyExpense(b)) || (a.dueDate ?? '9').localeCompare(b.dueDate ?? '9') || a.title.localeCompare(b.title)),
    [list],
  )
  const funds = useMemo(() => list.filter((e) => e.entryType === 'fund').sort((a, b) => (b.pledgedAmount ?? 0) - (a.pledgedAmount ?? 0)), [list])
  const emptyCount = expenses.filter(isEmptyExpense).length
  const shown = tab === 'expense' ? (hideEmpty ? expenses.filter((e) => !isEmptyExpense(e)) : expenses) : funds

  const remove = (e: BudgetRow) =>
    startTransition(async () => {
      removeOptimistic(e.id)
      const res = await deleteBudgetEntryAction(weddingId, e.id)
      setError(res.ok ? null : res.error)
    })

  const settle = (e: BudgetRow) => {
    setPendingId(e.id)
    startTransition(async () => {
      const res = await settleBudgetEntryAction(weddingId, e.id)
      setPendingId(null)
      if (!res.ok) return setError(res.error)
      setError(null)
      if (res.celebrate) celebrate({ ...res.celebrate, currency })
    })
  }

  const tabBtn = (key: Tab, label: string, n: number) => (
    <button
      key={key}
      type="button"
      role="tab"
      aria-selected={tab === key}
      onClick={() => setTab(key)}
      className={`relative min-h-11 px-4 text-xs font-medium tracking-[0.15em] uppercase transition-colors ${tab === key ? 'text-charcoal' : 'text-charcoal/70 hover:text-charcoal'}`}
    >
      {label} <span className="text-charcoal/60">({n})</span>
      {tab === key && <motion.span layoutId="budget-tab" className="absolute inset-x-2 -bottom-px h-0.5 bg-gold" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
    </button>
  )

  return (
    <div className="mt-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h4 className="text-xs font-medium tracking-[0.15em] uppercase">{t('allEntries')}</h4>
          <p className="mt-1 text-sm text-charcoal/75">{t('allEntriesHint')}</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-3 sm:flex sm:w-auto">
          <button type="button" className={btnPrimary} onClick={() => setEditing({ type: 'expense', entry: null })}>
            {t('logExpense')}
          </button>
          <button type="button" className={btnSecondary} onClick={() => setEditing({ type: 'fund', entry: null })}>
            {t('logFunding')}
          </button>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-b border-linen">
        <div role="tablist" aria-label={t('entries')} className="flex">
          {tabBtn('expense', t('expenses'), expenses.length)}
          {tabBtn('fund', t('funding'), funds.length)}
        </div>
        {tab === 'expense' && emptyCount > 0 && (
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-xs text-charcoal/75">
            <input type="checkbox" checked={hideEmpty} onChange={(e) => setHideEmpty(e.target.checked)} className="size-4 accent-sage" />
            {t('hideEmpty', { count: emptyCount })}
          </label>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-3 border border-red-800/30 bg-red-50 px-4 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {shown.length === 0 ? (
        <p className="py-10 text-center text-sm text-charcoal/75">
          {tab === 'expense' ? t('noExpenses') : t('noContributions')}
        </p>
      ) : (
        <motion.ul layout className="divide-y divide-linen" role="tabpanel">
          <AnimatePresence initial={false} mode="popLayout">
            {shown.map((e) => (
              <motion.li
                key={e.id}
                layout="position"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
                exit={{ opacity: 0, x: -16, transition: { duration: 0.2 } }}
                className="py-3"
              >
                {e.entryType === 'expense' ? (
                  <EntryRow
                    title={e.title}
                    meta={[optionLabel(tOpt, 'expenseCategory', e.category), e.dueDate ? t('due', { date: new Date(e.dueDate).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'short' }) }) : null].filter(Boolean).join(' · ')}
                    status={optionLabel(tOpt, 'paymentStatus', e.paymentStatus ?? 'Unpaid')}
                    tone={PAYMENT_TONE[e.paymentStatus ?? 'Unpaid'] ?? PAYMENT_TONE.Unpaid}
                    figures={[
                      [t('cost'), money(committedOf(e))],
                      [t('paid'), money(e.paidAmount)],
                      [t('left'), money(e.remainingBalance ?? Math.max(committedOf(e) - (e.paidAmount ?? 0), 0))],
                    ]}
                    progress={committedOf(e) > 0 ? ((e.paidAmount ?? 0) / committedOf(e)) * 100 : 0}
                    progressTone="bg-sage"
                    settleLabel={committedOf(e) > 0 && (e.paidAmount ?? 0) < committedOf(e) ? t('markPaid') : null}
                    settling={pendingId === e.id}
                    onSettle={() => settle(e)}
                    onEdit={() => setEditing({ type: 'expense', entry: e })}
                    onDelete={() => remove(e)}
                  />
                ) : (
                  <EntryRow
                    title={e.fundingSource ? optionLabel(tOpt, 'fundingSource', e.fundingSource) : e.title}
                    meta={isSeededContribution(e) ? null : e.title}
                    status={optionLabel(tOpt, 'fundingStatus', e.fundingStatus ?? 'Pledged')}
                    tone={FUNDING_TONE[e.fundingStatus ?? 'Pledged'] ?? FUNDING_TONE.Pledged}
                    figures={[
                      [t('pledged'), money(e.pledgedAmount)],
                      [t('received'), money(e.receivedAmount)],
                      [t('toCome'), money(Math.max((e.pledgedAmount ?? 0) - (e.receivedAmount ?? 0), 0))],
                    ]}
                    progress={(e.pledgedAmount ?? 0) > 0 ? ((e.receivedAmount ?? 0) / e.pledgedAmount!) * 100 : 0}
                    progressTone="bg-gold"
                    settleLabel={(e.pledgedAmount ?? 0) > (e.receivedAmount ?? 0) ? t('markReceived') : null}
                    settling={pendingId === e.id}
                    onSettle={() => settle(e)}
                    onEdit={() => setEditing({ type: 'fund', entry: e })}
                    onDelete={() => remove(e)}
                  />
                )}
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      )}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={
          editing?.entry
            ? editing.type === 'expense'
              ? t('editExpense')
              : t('editContribution')
            : editing?.type === 'fund'
              ? t('logTransfer')
              : t('logAnExpense')
        }
      >
        {editing && (
          <EntryForm
            key={`${editing.type}-${editing.entry?.id ?? 'new'}`}
            weddingId={weddingId}
            type={editing.type}
            entry={editing.entry}
            onTypeChange={(type) => setEditing({ type, entry: null })}
            onSaved={(state) => {
              setEditing(null)
              setTab(editing.type)
              if (state.status === 'success' && state.celebrate) celebrate({ ...state.celebrate, currency })
            }}
          />
        )}
      </Modal>
    </div>
  )
}

function EntryRow({
  title,
  meta,
  status,
  tone,
  figures,
  progress,
  progressTone,
  settleLabel,
  settling,
  onSettle,
  onEdit,
  onDelete,
}: {
  title: string
  meta: string | null
  status: string
  tone: string
  figures: [string, string][]
  progress: number
  progressTone: string
  settleLabel: string | null
  settling: boolean
  onSettle: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const t = useTranslations('Budget')
  const [confirming, setConfirming] = useState(false)
  return (
    <div className="grid gap-3 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1.6fr)_15.5rem] md:items-center md:gap-6">
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-3 md:block">
          <button type="button" onClick={onEdit} className="block min-w-0 text-left md:w-full" aria-label={t('editLabel', { title })}>
            <span className="block truncate font-serif text-lg leading-snug font-medium hover:text-sage">{title}</span>
            {meta && <span className="block truncate text-xs text-charcoal/75">{meta}</span>}
          </button>
          <span className={`block w-fit shrink-0 border px-2 py-0.5 text-[11px] tracking-wide whitespace-nowrap uppercase md:mt-1.5 ${tone}`}>{status}</span>
        </div>
      </div>

      <div>
        <dl className="grid grid-cols-3 gap-2 text-sm">
          {figures.map(([label, value]) => (
            <div key={label}>
              <dt className="text-[11px] tracking-[0.12em] text-charcoal/75 uppercase">{label}</dt>
              <dd className="font-medium tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-2 h-1 overflow-hidden bg-linen">
          <motion.div
            className={`h-full origin-left ${progressTone}`}
            initial={false}
            animate={{ scaleX: Math.min(progress, 100) / 100 }}
            transition={{ duration: 0.6, ease: EASE_OUT }}
          />
        </div>
      </div>

      <div className="flex items-center justify-end gap-1">
        {confirming ? (
          <>
            <button type="button" onClick={onDelete} className="min-h-11 bg-red-800 px-3 text-xs text-white hover:bg-red-900">
              {t('delete')}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="min-h-11 px-3 text-xs hover:underline">
              {t('keep')}
            </button>
          </>
        ) : (
          <>
            {settleLabel && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={onSettle}
                disabled={settling}
                className="min-h-11 border border-sage/50 px-3 text-xs font-medium tracking-wide whitespace-nowrap text-sage-dark transition-colors hover:bg-sage hover:text-ivory disabled:opacity-60"
              >
                {settling ? t('saving') : `✓ ${settleLabel}`}
              </motion.button>
            )}
            <button type="button" onClick={onEdit} aria-hidden="true" tabIndex={-1} className="min-h-11 px-3 text-xs font-medium tracking-[0.12em] text-sage uppercase hover:text-gold">
              {t('edit')}
            </button>
            <button type="button" onClick={() => setConfirming(true)} aria-label={t('deleteLabel', { title })} className="flex size-11 items-center justify-center text-xl leading-none text-charcoal/60 hover:text-red-800">
              ×
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function EntryForm({
  weddingId,
  type,
  entry,
  onTypeChange,
  onSaved,
}: {
  weddingId: number
  type: Tab
  entry: BudgetRow | null
  onTypeChange: (t: Tab) => void
  onSaved: (state: LogEntryState) => void
}) {
  const t = useTranslations('Budget')
  const [state, action] = useActionState(async (prev: LogEntryState, formData: FormData) => {
    const result = await logBudgetEntryAction(prev, formData)
    if (result.status === 'success') onSaved(result)
    return result
  }, { status: 'idle' } as LogEntryState)
  const err = (k: string) => (state.status === 'error' ? state.fieldErrors?.[k]?.[0] : undefined)
  const num = (v: number | null | undefined) => (v === null || v === undefined ? '' : String(v))

  return (
    <form action={action} noValidate className="space-y-5">
      {!entry && (
        <div className="grid grid-cols-2 border border-linen text-xs tracking-[0.15em] uppercase">
          {(['expense', 'fund'] as const).map((key) => (
            <button key={key} type="button" onClick={() => onTypeChange(key)} aria-pressed={type === key} className={`min-h-11 transition-colors ${type === key ? 'bg-sage text-ivory' : 'bg-white hover:bg-ivory'}`}>
              {key === 'expense' ? t('expense') : t('funding')}
            </button>
          ))}
        </div>
      )}

      <input type="hidden" name="weddingId" value={weddingId} />
      <input type="hidden" name="entryType" value={type} />
      {entry && <input type="hidden" name="id" value={entry.id} />}

      {state.status === 'error' && (
        <p role="alert" className="text-sm text-red-800">
          {state.message}
        </p>
      )}

      {type === 'expense' ? (
        <>
          <F name="title" label={t('whatFor')} placeholder={t('whatForPlaceholder')} defaultValue={entry?.title} error={err('title')} data-autofocus />
          <S name="category" label={t('category')} options={EXPENSE_CATEGORIES} group="expenseCategory" placeholder={t('choose')} defaultValue={entry?.category} error={err('category')} />
          <div className="grid grid-cols-3 gap-3">
            <F name="estimatedCost" label={t('estimated')} type="number" min={0} inputMode="decimal" defaultValue={num(entry?.estimatedCost)} error={err('estimatedCost')} />
            <F name="actualCost" label={t('actual')} type="number" min={0} inputMode="decimal" defaultValue={num(entry?.actualCost)} error={err('actualCost')} />
            <F name="paidAmount" label={t('paid')} type="number" min={0} inputMode="decimal" defaultValue={num(entry?.paidAmount)} error={err('paidAmount')} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <S name="paymentStatus" label={t('paymentStatus')} options={PAYMENT_STATUSES} group="paymentStatus" defaultValue={entry?.paymentStatus} />
            <F name="dueDate" label={t('dueDate')} type="date" defaultValue={entry?.dueDate?.slice(0, 10)} />
          </div>
        </>
      ) : (
        <>
          <S name="fundingSource" label={t('contributor')} options={FUNDING_SOURCES} group="fundingSource" placeholder={t('choose')} defaultValue={entry?.fundingSource} error={err('fundingSource')} />
          <S name="fundingStatus" label={t('status')} options={FUNDING_STATUSES} group="fundingStatus" defaultValue={entry?.fundingStatus} />
          <div className="grid grid-cols-2 gap-3">
            <F name="pledgedAmount" label={t('pledged')} type="number" min={0} inputMode="decimal" defaultValue={num(entry?.pledgedAmount)} error={err('pledgedAmount')} />
            <F name="receivedAmount" label={t('received')} type="number" min={0} inputMode="decimal" defaultValue={num(entry?.receivedAmount)} error={err('receivedAmount')} />
          </div>
        </>
      )}
      <div>
        <label htmlFor="le-notes" className={labelCls}>
          {t('notes')}
        </label>
        <textarea id="le-notes" name="notes" rows={2} defaultValue={entry?.notes ?? ''} className={inputCls} />
      </div>
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        <Save label={entry ? t('saveChanges') : t('saveEntry')} />
      </div>
    </form>
  )
}

function F({
  name,
  label,
  error,
  defaultValue,
  ...rest
}: { name: string; label: string; error?: string; defaultValue?: string | null; 'data-autofocus'?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'defaultValue'>) {
  return (
    <div>
      <label htmlFor={`le-${name}`} className={labelCls}>
        {label}
      </label>
      <input id={`le-${name}`} name={name} defaultValue={defaultValue ?? ''} aria-invalid={error ? true : undefined} className={inputCls} {...rest} />
      {error && <p className="mt-1 text-xs text-red-800">{error}</p>}
    </div>
  )
}

function S({
  name,
  label,
  options,
  group,
  placeholder,
  defaultValue,
  error,
}: {
  name: string
  label: string
  options: readonly string[]
  group: OptionGroup
  placeholder?: string
  defaultValue?: string | null
  error?: string
}) {
  const tOpt = useTranslations('Options')
  return (
    <div>
      <label htmlFor={`le-${name}`} className={labelCls}>
        {label}
      </label>
      <select id={`le-${name}`} name={name} defaultValue={defaultValue ?? ''} aria-invalid={error ? true : undefined} className={inputCls}>
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={o} value={o}>
            {optionLabel(tOpt, group, o)}
          </option>
        ))}
      </select>
      {error && <p className="mt-1 text-xs text-red-800">{error}</p>}
    </div>
  )
}

function Save({ label }: { label: string }) {
  const t = useTranslations('Budget')
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={btnPrimary}>
      {pending ? t('saving') : label}
    </button>
  )
}
