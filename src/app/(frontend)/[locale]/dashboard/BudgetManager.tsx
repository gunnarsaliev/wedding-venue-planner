'use client'

import { useActionState, useState, useTransition } from 'react'
import { useFormStatus } from 'react-dom'
import { useLocale, useTranslations } from 'next-intl'

import { ProgressBar } from '@/components/motion'
import { celebrate } from '@/components/motion/Celebration'
import { BudgetGauge } from '@/components/ui/BudgetGauge'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { btnPrimary, btnSecondary, inputCls, labelCls } from '@/components/ui/styles'
import { INTL_LOCALE } from '@/i18n/locales'
import { optionLabel, type OptionGroup } from '@/i18n/options'
import { EXPENSE_CATEGORIES, FUNDING_SOURCES, FUNDING_STATUSES, PAYMENT_STATUSES } from '@/lib/constants'

import { deleteBudgetEntryAction, logBudgetEntryAction, settleBudgetEntryAction, type LogEntryState } from './actions'
import { MenuOption, Popover } from './tasks/task-ui'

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
const committedOf = (e: BudgetRow) => ((e.actualCost ?? 0) > 0 ? e.actualCost! : (e.estimatedCost ?? 0))
type Group = { tab: Tab; key: string }
/** What the window shows: a category or contributor, one of its entries, or the form. */
type Sheet = {
  group?: Group
  entryId?: number
  form?: { type: Tab; entry: BudgetRow | null; preset?: string }
}

export type BudgetTotals = { pledged: number; committed: number; paid: number }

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
// Entries without one are counted with contingencies, as in the totals
const groupKey = (e: BudgetRow) => (e.entryType === 'expense' ? e.category || 'Legal, Fees & Contingencies' : e.fundingSource || 'Other')
/** [done, total] of an entry: paid of committed, or received of pledged. */
const amounts = (e: BudgetRow): [number, number] => (e.entryType === 'expense' ? [e.paidAmount ?? 0, committedOf(e)] : [e.receivedAmount ?? 0, e.pledgedAmount ?? 0])
const overOf = (e: BudgetRow) => (e.estimatedCost && e.actualCost ? Math.max(e.actualCost - e.estimatedCost, 0) : 0)

/**
 * The budget: a gauge, then one row per expense category or contributor. A row
 * opens its entries; an entry opens its details with the actions for it.
 */
export function BudgetManager({ weddingId, currency, totals, entries }: { weddingId: number; currency: string; totals: BudgetTotals; entries: BudgetRow[] }) {
  const t = useTranslations('Budget')
  const td = useTranslations('Dashboard')
  const tOpt = useTranslations('Options')
  const locale = useLocale()
  const [tab, setTab] = useState<Tab>('expense')
  const [showEmpty, setShowEmpty] = useState(false)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, startTransition] = useTransition()

  const money = (n: number | null | undefined) =>
    new Intl.NumberFormat(INTL_LOCALE[locale], { style: 'currency', currency, maximumFractionDigits: 0 }).format(n ?? 0)

  const nameOf = (group: Group) =>
    group.key === 'Other' ? t('other') : optionLabel(tOpt, group.tab === 'expense' ? 'expenseCategory' : 'fundingSource', group.key)
  const iconOf = (group: Group): IconName => (group.tab === 'expense' ? (CATEGORY_ICON[group.key as keyof typeof CATEGORY_ICON] ?? 'scales') : 'wallet')

  const entriesOf = (group: Group) => entries.filter((e) => e.entryType === group.tab && groupKey(e) === group.key)

  const rowsOf = (type: Tab) => {
    const known: string[] = [...(type === 'expense' ? EXPENSE_CATEGORIES : FUNDING_SOURCES)]
    const extra = entries.filter((e) => e.entryType === type && !known.includes(groupKey(e))).map(groupKey)
    return [...known, ...new Set(extra)].map((key) => {
      const list = entriesOf({ tab: type, key })
      const [done, total] = list.reduce(([d, s], e) => [d + amounts(e)[0], s + amounts(e)[1]], [0, 0])
      return { tab: type, key, done, total, over: list.reduce((sum, e) => sum + overOf(e), 0) }
    })
  }
  const allRows = rowsOf(tab)
  const rows = showEmpty ? allRows : allRows.filter((r) => r.done > 0 || r.total > 0)

  const overRows = rowsOf('expense').filter((r) => r.over > 0).sort((a, b) => b.over - a.over)
  const over = overRows.reduce((sum, r) => sum + r.over, 0)
  const left = totals.pledged - totals.committed

  const entry = sheet?.entryId ? (entries.find((e) => e.id === sheet.entryId) ?? null) : null
  const group = sheet?.group

  const remove = (e: BudgetRow) =>
    startTransition(async () => {
      const res = await deleteBudgetEntryAction(weddingId, e.id)
      setError(res.ok ? null : res.error)
      if (res.ok) setSheet((current) => (current?.group ? { group: current.group } : null))
    })

  const settle = (e: BudgetRow) =>
    startTransition(async () => {
      const res = await settleBudgetEntryAction(weddingId, e.id)
      if (!res.ok) return setError(res.error)
      setError(null)
      if (res.celebrate) celebrate({ ...res.celebrate, currency })
    })

  const openNew = (type: Tab, preset?: string) => setSheet((current) => ({ group: current?.group, form: { type, entry: null, preset } }))

  return (
    <div>
      {/* Gauge */}
      <div className="relative rounded-3xl bg-mist px-4 pt-6 pb-4">
        <div className="absolute top-2 right-2 z-10">
          <Popover
            label={t('more')}
            button={<Icon name="dotsVertical" />}
            buttonClassName="flex size-10 items-center justify-center rounded-full text-xl transition hover:bg-linen"
            align="end"
            panelClassName="w-60"
          >
            {(close) => (
              <>
                {(['expense', 'fund'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => {
                      close()
                      openNew(type)
                    }}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm font-medium hover:bg-mist"
                  >
                    {type === 'expense' ? t('logExpense') : t('logFunding')}
                  </button>
                ))}
                <MenuOption selected={showEmpty} onClick={() => setShowEmpty((v) => !v)}>
                  {t('showEmpty')}
                </MenuOption>
              </>
            )}
          </Popover>
        </div>
        <BudgetGauge
          fraction={totals.pledged ? totals.committed / totals.pledged : totals.committed > 0 ? 1 : 0}
          value={money(Math.abs(left))}
          caption={left >= 0 ? td('leftToSpend') : td('overBudget')}
          label={td('gaugeLabel', { committed: money(totals.committed), pledged: money(totals.pledged) })}
        />
        <ul className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 text-xs text-charcoal/65">
          {(
            [
              ['bg-lime', t('legendCommitted', { amount: money(totals.committed) })],
              ['bg-amber', t('legendPaid', { amount: money(totals.paid) })],
              ...(over > 0 ? [['bg-berry', t('legendOver', { amount: money(over) })]] : []),
            ] as [string, string][]
          ).map(([dot, label]) => (
            <li key={dot} className="flex items-center gap-1.5">
              <span aria-hidden="true" className={`size-2 rounded-full ${dot}`} />
              {label}
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-3 flex gap-1.5" role="group" aria-label={t('entries')}>
        {(['expense', 'fund'] as const).map((type) => (
          <button
            key={type}
            type="button"
            aria-pressed={tab === type}
            onClick={() => setTab(type)}
            className={`min-h-11 rounded-full px-5 text-sm font-medium transition-colors ${tab === type ? 'bg-charcoal text-white' : 'bg-mist hover:bg-linen'}`}
          >
            {type === 'expense' ? t('expenses') : t('funding')}
          </button>
        ))}
      </div>

      {error && !sheet && (
        <p role="alert" className="mt-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {rows.length === 0 ? (
        <div className="mt-3 rounded-3xl border border-dashed border-charcoal/20 px-6 py-10 text-center">
          <p className="text-sm text-charcoal/70">{tab === 'expense' ? t('noExpenses') : t('noContributions')}</p>
          <button type="button" onClick={() => openNew(tab)} className={`${btnPrimary} mt-4`}>
            {tab === 'expense' ? t('logExpense') : t('logFunding')}
          </button>
        </div>
      ) : (
        <ul className="mt-3 rounded-3xl border border-linen p-2">
          {rows.map((r) => {
            const pct = r.total ? Math.round((r.done / r.total) * 100) : 0
            return (
              <li key={r.key}>
                <button type="button" onClick={() => setSheet({ group: { tab: r.tab, key: r.key } })} className="flex w-full items-center gap-4 rounded-2xl p-2 text-left transition-colors hover:bg-mist">
                  <span aria-hidden="true" className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-mist text-2xl">
                    <Icon name={iconOf(r)} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex justify-between gap-3">
                      <span className="truncate font-medium">{nameOf(r)}</span>
                      <span className="text-sm tabular-nums">{pct}%</span>
                    </span>
                    <ProgressBar value={pct} className="mt-1.5 h-2 rounded-full bg-linen" barClassName="bg-brand rounded-full" label={nameOf(r)} />
                    <span className="mt-1 block text-xs text-charcoal/65 tabular-nums">
                      {money(r.done)} / {money(r.total)}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {overRows[0] && (
        <div className="mt-3 flex items-center gap-3 rounded-3xl border border-linen bg-gradient-to-r from-white to-berry/10 p-4">
          <p className="min-w-0 flex-1 text-sm">{t('overAlert', { category: nameOf(overRows[0]), amount: money(overRows[0].over) })}</p>
          <button type="button" onClick={() => setSheet({ group: { tab: 'expense', key: overRows[0].key } })} className={`${btnPrimary} shrink-0`}>
            {t('review')}
          </button>
        </div>
      )}

      <Modal
        open={sheet !== null}
        onClose={() => setSheet(null)}
        size="lg"
        fullScreenOnPhones
        title={
          sheet?.form
            ? sheet.form.entry
              ? sheet.form.type === 'expense'
                ? t('editExpense')
                : t('editContribution')
              : sheet.form.type === 'fund'
                ? t('logTransfer')
                : t('logAnExpense')
            : entry
              ? t('entryDetails')
              : group
                ? nameOf(group)
                : ''
        }
      >
        {sheet?.form ? (
          <EntryForm
            key={`${sheet.form.type}-${sheet.form.entry?.id ?? 'new'}`}
            weddingId={weddingId}
            type={sheet.form.type}
            entry={sheet.form.entry}
            preset={sheet.form.preset}
            onTypeChange={(type) => openNew(type)}
            onSaved={(state) => {
              setTab(sheet.form!.type)
              setSheet(sheet.entryId ? { group: sheet.group, entryId: sheet.entryId } : sheet.group ? { group: sheet.group } : null)
              if (state.status === 'success' && state.celebrate) celebrate({ ...state.celebrate, currency })
            }}
          />
        ) : entry ? (
          <EntryDetails
            key={entry.id}
            entry={entry}
            money={money}
            busy={busy}
            error={error}
            onBack={() => setSheet({ group })}
            onSettle={() => settle(entry)}
            onEdit={() => setSheet({ group, entryId: entry.id, form: { type: entry.entryType, entry } })}
            onDelete={() => remove(entry)}
          />
        ) : group ? (
          <div>
            {entriesOf(group).length === 0 ? (
              <p className="py-6 text-center text-sm text-charcoal/70">{group.tab === 'expense' ? t('noExpenses') : t('noContributions')}</p>
            ) : (
              <ul className="rounded-3xl border border-linen p-2">
                {entriesOf(group).map((e) => {
                  const [done, total] = amounts(e)
                  return (
                    <li key={e.id}>
                      <button type="button" onClick={() => setSheet({ group, entryId: e.id })} className="flex w-full items-center justify-between gap-3 rounded-2xl p-3 text-left hover:bg-mist">
                        <span className="min-w-0">
                          <span className="block truncate font-medium">{e.title}</span>
                          <span className="block text-xs text-charcoal/65 tabular-nums">
                            {money(done)} / {money(total)}
                          </span>
                        </span>
                        <span className="shrink-0 rounded-full bg-mist px-3 py-1.5 text-xs font-medium">
                          {e.entryType === 'expense' ? optionLabel(tOpt, 'paymentStatus', e.paymentStatus ?? 'Unpaid') : optionLabel(tOpt, 'fundingStatus', e.fundingStatus ?? 'Pledged')}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            <button type="button" onClick={() => openNew(group.tab, group.key === 'Other' ? undefined : group.key)} className={`${btnSecondary} mt-4 w-full`}>
              {group.tab === 'expense' ? t('logExpense') : t('logFunding')}
            </button>
          </div>
        ) : null}
      </Modal>
    </div>
  )
}

/** Everything recorded about one entry, with the actions for it. */
function EntryDetails({
  entry,
  money,
  busy,
  error,
  onBack,
  onSettle,
  onEdit,
  onDelete,
}: {
  entry: BudgetRow
  money: (n: number | null | undefined) => string
  busy: boolean
  error: string | null
  onBack: () => void
  onSettle: () => void
  onEdit: () => void
  onDelete: () => void
}) {
  const t = useTranslations('Budget')
  const tOpt = useTranslations('Options')
  const locale = useLocale()
  const [confirming, setConfirming] = useState(false)
  const expense = entry.entryType === 'expense'
  const [done, total] = amounts(entry)

  const facts: [string, string | null][] = expense
    ? [
        [t('category'), optionLabel(tOpt, 'expenseCategory', entry.category)],
        [t('estimated'), money(entry.estimatedCost)],
        [t('actual'), money(entry.actualCost)],
        [t('paid'), money(entry.paidAmount)],
        [t('left'), money(entry.remainingBalance ?? Math.max(total - done, 0))],
        [t('paymentStatus'), optionLabel(tOpt, 'paymentStatus', entry.paymentStatus ?? 'Unpaid')],
        [t('dueDate'), entry.dueDate ? new Date(entry.dueDate).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric' }) : null],
        [t('notes'), entry.notes],
      ]
    : [
        [t('contributor'), entry.fundingSource ? optionLabel(tOpt, 'fundingSource', entry.fundingSource) : null],
        [t('pledged'), money(entry.pledgedAmount)],
        [t('received'), money(entry.receivedAmount)],
        [t('toCome'), money(Math.max(total - done, 0))],
        [t('status'), optionLabel(tOpt, 'fundingStatus', entry.fundingStatus ?? 'Pledged')],
        [t('notes'), entry.notes],
      ]

  return (
    <div>
      <button type="button" onClick={onBack} className="inline-flex min-h-11 items-center gap-1 text-sm text-charcoal/65 hover:text-charcoal">
        ← {t('back')}
      </button>
      <p className="text-2xl font-semibold break-words">{entry.title}</p>
      <dl className="mt-4 divide-y divide-linen rounded-3xl border border-linen px-4">
        {facts.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-3 text-sm">
            <dt className="shrink-0 text-charcoal/65">{label}</dt>
            <dd className="min-w-0 text-right font-medium break-words">{value || '—'}</dd>
          </div>
        ))}
      </dl>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-800">
          {error}
        </p>
      )}
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {total > done && (
          <button type="button" onClick={onSettle} disabled={busy} className={btnPrimary}>
            {busy ? t('saving') : expense ? t('markPaid') : t('markReceived')}
          </button>
        )}
        <button type="button" onClick={onEdit} className={btnSecondary}>
          <Icon name="pencil" />
          {t('edit')}
        </button>
      </div>
      <div className="mt-3 flex justify-center gap-2">
        {confirming ? (
          <>
            <button type="button" onClick={onDelete} disabled={busy} className="min-h-11 rounded-full bg-red-800 px-5 text-sm font-medium text-white">
              {t('delete')}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="min-h-11 px-3 text-sm hover:underline">
              {t('keep')}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="min-h-11 px-3 text-sm font-medium text-red-800 hover:underline">
            {t('deleteLabel', { title: entry.title })}
          </button>
        )}
      </div>
    </div>
  )
}

function EntryForm({
  weddingId,
  type,
  entry,
  preset,
  onTypeChange,
  onSaved,
}: {
  weddingId: number
  type: Tab
  entry: BudgetRow | null
  /** Starting category or contributor for a new entry. */
  preset?: string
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
        <div className="grid grid-cols-2 gap-1 rounded-full bg-mist p-1 text-sm">
          {(['expense', 'fund'] as const).map((key) => (
            <button key={key} type="button" onClick={() => onTypeChange(key)} aria-pressed={type === key} className={`min-h-11 rounded-full transition-colors ${type === key ? 'bg-charcoal text-white' : 'hover:bg-linen'}`}>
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
          <S name="category" label={t('category')} options={EXPENSE_CATEGORIES} group="expenseCategory" placeholder={t('choose')} defaultValue={entry ? entry.category : preset} error={err('category')} />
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
          <S name="fundingSource" label={t('contributor')} options={FUNDING_SOURCES} group="fundingSource" placeholder={t('choose')} defaultValue={entry ? entry.fundingSource : preset} error={err('fundingSource')} />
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
