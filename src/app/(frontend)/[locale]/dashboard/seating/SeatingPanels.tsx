'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { Icon, type IconName } from '@/components/ui/Icon'
import { inputCls, labelCls } from '@/components/ui/styles'
import { optionLabel } from '@/i18n/options'
import { isMinor, isSeatable, type ChildSeating } from '@/lib/seating/arrange'
import { MAX_SEATS, TABLE_SHAPES, type TableShape } from '@/lib/seating/constants'
import type { PlannerGuest, PlannerRule, PlannerTable } from '@/lib/seating/service'

import { SIDE_STYLE, initials } from './FloorPlan'

export const SHAPE_ICON: Record<TableShape, IconName> = { round: 'tableRound', long: 'tableLong', square: 'tableSquare' }

const iconBtn =
  'inline-flex size-9 items-center justify-center border border-linen bg-white transition-colors hover:border-gold/60 disabled:opacity-40 active:scale-95'

/* ------------------------------------------------------------------ */
/* Selected table                                                      */
/* ------------------------------------------------------------------ */

export function TablePanel({
  table,
  tables,
  guests,
  onChange,
  onDelete,
  onUnseat,
  onMove,
  onClose,
}: {
  table: PlannerTable
  tables: PlannerTable[]
  guests: PlannerGuest[]
  onChange: (patch: Partial<Pick<PlannerTable, 'name' | 'shape' | 'seats' | 'rotation'>>) => void
  onDelete: () => void
  onUnseat: (guestId: number) => void
  onMove: (guestId: number, tableId: number) => void
  onClose: () => void
}) {
  const t = useTranslations('Seating')
  const tOpt = useTranslations('Options')
  const [name, setName] = useState(table.name)
  const [confirming, setConfirming] = useState(false)
  const seated = guests.filter((g) => g.tableId === table.id && isSeatable(g))

  const commitName = () => {
    const next = name.trim()
    if (next && next !== table.name) onChange({ name: next })
    else setName(table.name)
  }

  return (
    <motion.aside
      key={table.id}
      initial={{ opacity: 0, x: 24 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      aria-label={table.name}
      className="border border-linen bg-white p-4"
    >
      <div className="flex items-start justify-between gap-2">
        <label className="min-w-0 flex-1">
          <span className={labelCls}>{t('panel.name')}</span>
          <input
            value={name}
            maxLength={40}
            onChange={(e) => setName(e.target.value)}
            onBlur={commitName}
            onKeyDown={(e) => e.key === 'Enter' && (e.currentTarget as HTMLInputElement).blur()}
            className={`${inputCls} mt-1.5`}
          />
        </label>
        <button type="button" onClick={onClose} aria-label={t('panel.close')} className={`${iconBtn} mt-6 shrink-0`}>
          <Icon name="x" />
        </button>
      </div>

      <fieldset className="mt-4">
        <legend className={labelCls}>{t('panel.shape')}</legend>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5">
          {TABLE_SHAPES.map((shape) => (
            <button
              key={shape}
              type="button"
              aria-pressed={table.shape === shape}
              onClick={() => onChange({ shape })}
              className={`relative inline-flex min-h-9 items-center justify-center gap-1.5 border text-xs transition-colors ${
                table.shape === shape ? 'border-charcoal bg-charcoal text-ivory' : 'border-linen bg-white hover:border-gold/60'
              }`}
            >
              {table.shape === shape && <motion.span layoutId="shape-pill" className="absolute inset-0 bg-charcoal" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
              <Icon name={SHAPE_ICON[shape]} className="relative" />
              <span className="relative">{t(`shapes.${shape}`)}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <div>
          <p className={labelCls}>{t('panel.seats')}</p>
          <div className="mt-1.5 flex items-center gap-2">
            <button type="button" aria-label="−" disabled={table.seats <= 1} onClick={() => onChange({ seats: table.seats - 1 })} className={iconBtn}>
              <Icon name="minus" />
            </button>
            <motion.span key={table.seats} initial={{ y: -6, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="w-8 text-center font-serif text-xl tabular-nums">
              {table.seats}
            </motion.span>
            <button type="button" aria-label="+" disabled={table.seats >= MAX_SEATS} onClick={() => onChange({ seats: table.seats + 1 })} className={iconBtn}>
              <Icon name="plus" />
            </button>
          </div>
        </div>
        <div>
          <p className={labelCls}>{t('panel.rotate')}</p>
          <div className="mt-1.5 flex items-center gap-2">
            <button type="button" aria-label={t('panel.rotateLeft')} onClick={() => onChange({ rotation: (table.rotation + 345) % 360 })} className={iconBtn}>
              <Icon name="rotateLeft" />
            </button>
            <button type="button" aria-label={t('panel.rotateRight')} onClick={() => onChange({ rotation: (table.rotation + 15) % 360 })} className={iconBtn}>
              <Icon name="rotateRight" />
            </button>
            <span className="text-xs text-charcoal/60 tabular-nums">{table.rotation}°</span>
          </div>
        </div>
      </div>

      <h3 className={`${labelCls} mt-5`}>
        {t('panel.guests')} <span className="text-charcoal/55">({seated.length})</span>
      </h3>
      {seated.length === 0 ? (
        <p className="mt-2 text-sm text-charcoal/65">{t('panel.empty')}</p>
      ) : (
        <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto pr-1">
          <AnimatePresence initial={false}>
            {seated.map((g) => (
              <motion.li
                key={g.id}
                layout
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="flex items-center gap-2 text-sm"
              >
                <span className={`flex size-6 shrink-0 items-center justify-center rounded-full border text-[9px] ${SIDE_STYLE[g.side ?? ''] ?? 'border-charcoal/20 bg-white'}`}>
                  {initials(g.name)}
                </span>
                <span className="min-w-0 flex-1 truncate" title={g.name}>
                  {g.name}
                  {isMinor(g) && <span className="block text-[11px] leading-tight text-charcoal/60">{optionLabel(tOpt, 'guestType', g.type)}</span>}
                </span>
                <select
                  aria-label={t('panel.moveTo')}
                  value=""
                  onChange={(e) => e.target.value && onMove(g.id, Number(e.target.value))}
                  className="max-w-24 border border-linen bg-white px-1 py-1 text-xs"
                >
                  <option value="">{t('panel.moveTo')}</option>
                  {tables
                    .filter((x) => x.id !== table.id)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </select>
                <button type="button" aria-label={t('panel.remove', { name: g.name })} onClick={() => onUnseat(g.id)} className="p-1 text-charcoal/55 hover:text-red-800">
                  <Icon name="x" />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}

      <div className="mt-5 border-t border-linen pt-4">
        <AnimatePresence mode="wait" initial={false}>
          {confirming ? (
            <motion.div key="confirm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-2">
              <p className="text-sm text-red-900">{t('panel.confirmDelete', { name: table.name })}</p>
              <div className="flex gap-2">
                <button type="button" onClick={onDelete} className="inline-flex min-h-9 items-center gap-1.5 bg-red-800 px-3 text-xs tracking-[0.12em] text-white uppercase">
                  <Icon name="trash" />
                  {t('panel.delete')}
                </button>
                <button type="button" onClick={() => setConfirming(false)} className="min-h-9 px-3 text-xs tracking-[0.12em] uppercase hover:text-sage">
                  {t('cancel')}
                </button>
              </div>
            </motion.div>
          ) : (
            <motion.button
              key="ask"
              type="button"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirming(true)}
              className="inline-flex items-center gap-1.5 text-xs tracking-[0.12em] text-red-800 uppercase hover:underline"
            >
              <Icon name="trash" />
              {t('panel.delete')}
            </motion.button>
          )}
        </AnimatePresence>
      </div>
    </motion.aside>
  )
}

/* ------------------------------------------------------------------ */
/* Rules                                                               */
/* ------------------------------------------------------------------ */

export function RulesPanel({
  guests,
  rules,
  onAdd,
  onDelete,
  onClose,
}: {
  guests: PlannerGuest[]
  rules: PlannerRule[]
  onAdd: (a: number, b: number, type: 'together' | 'apart') => Promise<boolean>
  onDelete: (id: number) => void
  onClose: () => void
}) {
  const t = useTranslations('Seating')
  const [type, setType] = useState<'together' | 'apart'>('apart')
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const [busy, setBusy] = useState(false)
  const options = guests.filter(isSeatable)
  const nameOf = (id: number) => guests.find((g) => g.id === id)?.name ?? '?'

  const add = async () => {
    if (!a || !b || a === b) return
    setBusy(true)
    const ok = await onAdd(Number(a), Number(b), type)
    setBusy(false)
    if (ok) {
      setA('')
      setB('')
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/30 p-0 backdrop-blur-[2px] sm:items-center sm:p-6"
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="rules-title"
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 380, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto border border-linen bg-ivory p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="rules-title" className="font-serif text-2xl">
            {t('rulesPanel.title')}
          </h2>
          <button type="button" autoFocus onClick={onClose} aria-label={t('panel.close')} className={iconBtn}>
            <Icon name="x" />
          </button>
        </div>
        <p className="mt-2 text-sm text-charcoal/75">{t('rulesPanel.intro')}</p>

        <div className="mt-5 space-y-3 border border-linen bg-white p-4">
          <div className="grid grid-cols-2 gap-1.5">
            {(['together', 'apart'] as const).map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={type === k}
                onClick={() => setType(k)}
                className={`relative inline-flex min-h-10 items-center justify-center gap-1.5 border text-sm transition-colors ${type === k ? 'border-charcoal bg-charcoal text-ivory' : 'border-linen hover:border-gold/60'}`}
              >
                {type === k && <motion.span layoutId="rule-pill" className="absolute inset-0 bg-charcoal" transition={{ type: 'spring', stiffness: 500, damping: 36 }} />}
                <Icon name={k === 'together' ? 'link' : 'linkBreak'} className="relative" />
                <span className="relative">{t(`rulesPanel.${k}`)}</span>
              </button>
            ))}
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              [a, setA, 'guestA'],
              [b, setB, 'guestB'],
            ].map(([value, set, label]) => (
              <label key={label as string}>
                <span className={labelCls}>{t(`rulesPanel.${label as 'guestA' | 'guestB'}`)}</span>
                <select value={value as string} onChange={(e) => (set as (v: string) => void)(e.target.value)} className={`${inputCls} mt-1.5`}>
                  <option value="">—</option>
                  {options.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                      {g.group ? ` (${g.group})` : ''}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
          <button
            type="button"
            disabled={!a || !b || a === b || busy}
            onClick={add}
            className="inline-flex min-h-10 items-center gap-1.5 bg-sage px-4 text-[11px] tracking-[0.15em] text-ivory uppercase transition hover:bg-sage-dark disabled:opacity-40"
          >
            <Icon name="plus" />
            {t('rulesPanel.add')}
          </button>
        </div>

        {rules.length === 0 ? (
          <p className="mt-5 text-sm text-charcoal/65">{t('rulesPanel.empty')}</p>
        ) : (
          <ul className="mt-5 divide-y divide-linen border-y border-linen">
            <AnimatePresence initial={false}>
              {rules.map((r) => (
                <motion.li key={r.id} layout initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="flex items-center gap-3 py-2.5 text-sm">
                  <Icon name={r.type === 'together' ? 'link' : 'linkBreak'} className={r.type === 'together' ? 'text-sage' : 'text-red-800'} />
                  <span className="flex-1">{t(r.type === 'together' ? 'rulesPanel.togetherLine' : 'rulesPanel.apartLine', { a: nameOf(r.a), b: nameOf(r.b) })}</span>
                  <button type="button" aria-label={t('rulesPanel.delete')} onClick={() => onDelete(r.id)} className="p-1 text-charcoal/55 hover:text-red-800">
                    <Icon name="trash" />
                  </button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        )}
      </motion.div>
    </motion.div>
  )
}

/* ------------------------------------------------------------------ */
/* Auto-arrange                                                        */
/* ------------------------------------------------------------------ */

export function AutoArrangePanel({
  busy,
  hasChildren,
  hasKidsTable,
  onRun,
  onClose,
}: {
  busy: boolean
  hasChildren: boolean
  /** The plan already has a table where only children sit, so keep using it by default. */
  hasKidsTable: boolean
  onRun: (mode: 'fill' | 'all', children: ChildSeating, addTablesIfNeeded: boolean) => void
  onClose: () => void
}) {
  const t = useTranslations('Seating')
  const [mode, setMode] = useState<'fill' | 'all'>('fill')
  const [children, setChildren] = useState<ChildSeating>(hasKidsTable ? 'kidsTable' : 'family')
  const [addTables, setAddTables] = useState(true)
  return (
    <motion.div
      role="dialog"
      aria-labelledby="auto-title"
      initial={{ opacity: 0, y: -8, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.98 }}
      transition={{ duration: 0.18 }}
      onKeyDown={(e) => e.key === 'Escape' && onClose()}
      className="absolute top-full left-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] border border-linen bg-white p-4 shadow-[0_18px_50px_-24px_rgba(44,42,41,0.55)]"
    >
      <h2 id="auto-title" className="flex items-center gap-2 font-serif text-lg">
        <Icon name="magicWand" className="text-gold" />
        {t('autoTitle')}
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-charcoal/70">{t('autoHint')}</p>
      <fieldset className="mt-3 space-y-2">
        {(['fill', 'all'] as const).map((m) => (
          <label key={m} className={`flex cursor-pointer items-start gap-2 border p-2.5 text-sm transition-colors ${mode === m ? 'border-gold/60 bg-gold/5' : 'border-linen'}`}>
            <input type="radio" name="auto-mode" checked={mode === m} onChange={() => setMode(m)} className="mt-0.5 accent-[var(--color-sage)]" />
            <span>
              {t(m === 'fill' ? 'autoFill' : 'autoAll')}
              {m === 'all' && <span className="block text-xs text-red-800">{t('autoAllWarning')}</span>}
            </span>
          </label>
        ))}
      </fieldset>
      {hasChildren && (
        <fieldset className="mt-4">
          <legend className={labelCls}>{t('children.title')}</legend>
          <div className="mt-1.5 grid grid-cols-2 gap-2">
            {(['family', 'kidsTable'] as const).map((c) => (
              <label key={c} className={`flex cursor-pointer items-start gap-2 border p-2.5 text-sm transition-colors ${children === c ? 'border-gold/60 bg-gold/5' : 'border-linen'}`}>
                <input type="radio" name="auto-children" checked={children === c} onChange={() => setChildren(c)} className="mt-0.5 accent-[var(--color-sage)]" />
                {t(`children.${c}`)}
              </label>
            ))}
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-charcoal/70">{t(`children.${children}Hint`)}</p>
        </fieldset>
      )}
      <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm">
        <input type="checkbox" checked={addTables} onChange={(e) => setAddTables(e.target.checked)} className="accent-[var(--color-sage)]" />
        {t('autoAddTables')}
      </label>
      <div className="mt-4 flex items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => onRun(mode, hasChildren ? children : 'family', addTables)}
          className="inline-flex min-h-10 items-center gap-1.5 bg-charcoal px-4 text-[11px] tracking-[0.15em] text-ivory uppercase transition hover:bg-sage disabled:opacity-60"
        >
          <motion.span animate={busy ? { rotate: 360 } : { rotate: 0 }} transition={busy ? { repeat: Infinity, duration: 1, ease: 'linear' } : {}} className="flex">
            <Icon name="magicWand" />
          </motion.span>
          {busy ? t('autoRunning') : t('autoRun')}
        </button>
        <button type="button" onClick={onClose} className="text-xs tracking-[0.12em] uppercase hover:text-sage">
          {t('cancel')}
        </button>
      </div>
    </motion.div>
  )
}
