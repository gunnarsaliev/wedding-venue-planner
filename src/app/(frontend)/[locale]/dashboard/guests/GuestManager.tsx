'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useActionState, useDeferredValue, useEffect, useMemo, useOptimistic, useState, useTransition } from 'react'
import { useFormStatus } from 'react-dom'
import { useLocale, useTranslations } from 'next-intl'

import { AnimatedNumber, EASE_OUT } from '@/components/motion'
import { Modal } from '@/components/ui/Modal'
import { btnPrimary, btnSecondary, inputCls, labelCls } from '@/components/ui/styles'
import { getPathname } from '@/i18n/navigation'
import { optionLabel, type OptionGroup } from '@/i18n/options'
import { GUEST_SIDES, GUEST_TYPES, RSVP_STATUSES } from '@/lib/constants'

import { deleteGuestAction, saveGuestAction, setGuestRsvpAction, type FormState } from '../manageActions'

export type GuestRow = {
  id: number
  fullName: string
  slug: string | null
  email: string | null
  phone: string | null
  side: string | null
  groupOrFamily: string | null
  guestType: string
  rsvpStatus: string
  tableNumber: string | null
  dietaryRestrictions: string | null
  needsAccommodation: boolean
  assignedHotel: number | null
  songRequest: string | null
}

type Venue = { id: number; name: string }
type Rsvp = (typeof RSVP_STATUSES)[number]

const RSVP_STYLE: Record<string, string> = {
  Attending: 'border-sage bg-sage text-ivory',
  Pending: 'border-gold/70 bg-gold-light/20 text-charcoal',
  Declined: 'border-charcoal/30 bg-linen text-charcoal/80',
}

const SORTS = {
  name: { label: 'sortName', fn: (a: GuestRow, b: GuestRow) => a.fullName.localeCompare(b.fullName) },
  rsvp: { label: 'sortRsvp', fn: (a: GuestRow, b: GuestRow) => RSVP_STATUSES.indexOf(a.rsvpStatus as Rsvp) - RSVP_STATUSES.indexOf(b.rsvpStatus as Rsvp) || a.fullName.localeCompare(b.fullName) },
  table: {
    label: 'sortTable',
    fn: (a: GuestRow, b: GuestRow) =>
      (a.tableNumber ?? '~').localeCompare(b.tableNumber ?? '~', undefined, { numeric: true }) || a.fullName.localeCompare(b.fullName),
  },
  group: { label: 'sortGroup', fn: (a: GuestRow, b: GuestRow) => (a.groupOrFamily ?? '~').localeCompare(b.groupOrFamily ?? '~') || a.fullName.localeCompare(b.fullName) },
} as const

export function GuestManager({
  weddingId,
  weddingSlug,
  estimatedGuests,
  guests,
  venues,
}: {
  weddingId: number
  weddingSlug: string
  estimatedGuests: number | null
  guests: GuestRow[]
  venues: Venue[]
}) {
  const t = useTranslations('Guests')
  const tOpt = useTranslations('Options')
  const locale = useLocale()
  const [query, setQuery] = useState('')
  const search = useDeferredValue(query.trim().toLowerCase())
  const [rsvp, setRsvp] = useState<Rsvp | ''>('')
  const [side, setSide] = useState('')
  const [sort, setSort] = useState<keyof typeof SORTS>('name')
  const [editing, setEditing] = useState<GuestRow | 'new' | null>(null)
  const [toast, setToast] = useState<{ id: number; text: string; tone: 'ok' | 'error' } | null>(null)
  const [, startTransition] = useTransition()

  type Patch = { type: 'rsvp'; id: number; rsvpStatus: string } | { type: 'delete'; id: number }
  const [list, patch] = useOptimistic(guests, (state, p: Patch) =>
    p.type === 'delete' ? state.filter((g) => g.id !== p.id) : state.map((g) => (g.id === p.id ? { ...g, rsvpStatus: p.rsvpStatus } : g)),
  )

  // Toasts disappear on their own
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])
  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => setToast((prev) => ({ id: (prev?.id ?? 0) + 1, text, tone }))

  const copyInviteLink = async (g: GuestRow) => {
    if (!g.slug) return
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${getPathname({ href: `/rsvp/${weddingSlug}/${g.slug}`, locale })}`)
      notify(t('copied', { name: g.fullName }))
    } catch {
      notify(t('copyFailed'), 'error')
    }
  }

  const counts = useMemo(() => {
    const c = { total: list.length, Attending: 0, Pending: 0, Declined: 0, dietary: 0, accommodation: 0 }
    for (const g of list) {
      c[g.rsvpStatus as Rsvp]++
      if (g.rsvpStatus !== 'Declined' && g.dietaryRestrictions?.trim()) c.dietary++
      if (g.rsvpStatus !== 'Declined' && g.needsAccommodation) c.accommodation++
    }
    return c
  }, [list])

  const filtered = useMemo(
    () =>
      list
        .filter(
          (g) =>
            (!rsvp || g.rsvpStatus === rsvp) &&
            (!side || g.side === side) &&
            (!search || [g.fullName, g.email, g.groupOrFamily, g.tableNumber, g.dietaryRestrictions].some((v) => v?.toLowerCase().includes(search))),
        )
        .sort(SORTS[sort].fn),
    [list, rsvp, side, search, sort],
  )

  const changeRsvp = (g: GuestRow, rsvpStatus: string) =>
    startTransition(async () => {
      patch({ type: 'rsvp', id: g.id, rsvpStatus })
      const res = await setGuestRsvpAction(weddingId, g.id, rsvpStatus)
      if (!res.ok) notify(res.error, 'error')
    })

  const remove = (g: GuestRow) =>
    startTransition(async () => {
      setEditing(null)
      patch({ type: 'delete', id: g.id })
      const res = await deleteGuestAction(weddingId, g.id)
      notify(res.ok ? t('removed', { name: g.fullName }) : res.error, res.ok ? 'ok' : 'error')
    })

  const exportCsv = () => {
    const cols: (keyof GuestRow)[] = ['fullName', 'side', 'groupOrFamily', 'guestType', 'rsvpStatus', 'tableNumber', 'dietaryRestrictions', 'needsAccommodation', 'email', 'phone', 'songRequest']
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const csv = [cols.join(','), ...filtered.map((g) => cols.map((c) => esc(g[c])).join(','))].join('\n')
    const url = URL.createObjectURL(new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `${weddingSlug}-guests.csv` })
    a.click()
    URL.revokeObjectURL(url)
  }

  const chip = (value: Rsvp | '', label: string, n: number, tone: string) => (
    <button
      key={label}
      type="button"
      aria-pressed={rsvp === value}
      onClick={() => setRsvp(value)}
      className={`relative min-h-11 border px-4 py-2 text-left transition ${rsvp === value ? 'border-charcoal bg-charcoal text-ivory' : 'border-linen bg-paper hover:border-charcoal/40'}`}
    >
      <span className={`block font-serif text-2xl leading-none font-medium ${rsvp === value ? '' : tone}`}>
        <AnimatedNumber value={n} />
      </span>
      <span className="mt-1 block text-[11px] tracking-[0.15em] uppercase">{label}</span>
    </button>
  )

  return (
    <>
      {/* Summary + RSVP filters (tap a number to filter) */}
      <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {chip('', estimatedGuests ? t('ofInvited', { count: estimatedGuests }) : t('allGuests'), counts.total, 'text-charcoal')}
        {chip('Attending', optionLabel(tOpt, 'rsvpStatus', 'Attending'), counts.Attending, 'text-sage')}
        {chip('Pending', optionLabel(tOpt, 'rsvpStatus', 'Pending'), counts.Pending, 'text-gold')}
        {chip('Declined', optionLabel(tOpt, 'rsvpStatus', 'Declined'), counts.Declined, 'text-charcoal/75')}
      </div>
      <p className="mt-3 text-sm text-charcoal/75">
        {t('needs', { dietary: counts.dietary, accommodation: counts.accommodation })}
      </p>

      {/* Toolbar */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1">
          <span className="sr-only">{t('search')}</span>
          <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-charcoal/60">
            ⌕
          </span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchPlaceholder')}
            className={`${inputCls} mt-0 pl-9`}
          />
        </label>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <select aria-label={t('filterSide')} value={side} onChange={(e) => setSide(e.target.value)} className={`${inputCls} mt-0 sm:w-40`}>
            <option value="">{t('bothSides')}</option>
            {GUEST_SIDES.map((s) => (
              <option key={s} value={s}>
                {optionLabel(tOpt, 'guestSide', s)}
              </option>
            ))}
          </select>
          <select aria-label={t('sortLabel')} value={sort} onChange={(e) => setSort(e.target.value as keyof typeof SORTS)} className={`${inputCls} mt-0 sm:w-40`}>
            {Object.entries(SORTS).map(([k, v]) => (
              <option key={k} value={k}>
                {t('sortPrefix', { label: t(v.label) })}
              </option>
            ))}
          </select>
        </div>
        <button type="button" onClick={() => setEditing('new')} className={`${btnPrimary} min-h-11 whitespace-nowrap`}>
          {t('add')}
        </button>
      </div>

      <div className="mt-3 flex items-center justify-between text-xs text-charcoal/75">
        <span aria-live="polite">
          {t('showing', { shown: filtered.length, total: list.length })}
        </span>
        <button type="button" onClick={exportCsv} disabled={filtered.length === 0} className="min-h-11 px-1 font-medium tracking-[0.12em] text-sage uppercase hover:text-gold disabled:opacity-50">
          {t('exportCsv')}
        </button>
      </div>

      {/* Desktop column headings */}
      <div className="mt-2 hidden grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_7.5rem_4.5rem_minmax(0,1.2fr)_7rem] gap-4 border-b border-charcoal/20 px-4 pb-2 text-[11px] font-medium tracking-[0.15em] text-charcoal/75 uppercase md:grid">
        <span>{t('colGuest')}</span>
        <span>{t('colSide')}</span>
        <span>{t('colRsvp')}</span>
        <span>{t('colTable')}</span>
        <span>{t('colDietary')}</span>
        <span className="sr-only">{t('colActions')}</span>
      </div>

      {list.length === 0 ? (
        <div className="mt-4 border border-dashed border-charcoal/25 px-6 py-14 text-center">
          <p className="font-serif text-2xl">{t('emptyTitle')}</p>
          <p className="mt-2 text-sm text-charcoal/75">{t('emptyBody')}</p>
          <button type="button" onClick={() => setEditing('new')} className={`${btnPrimary} mt-6`}>
            {t('addFirst')}
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <p className="mt-4 py-10 text-center text-sm text-charcoal/75">{t('noMatch')}</p>
      ) : (
        <motion.ul layout className="mt-2 space-y-2 md:space-y-0 md:divide-y md:divide-linen md:border-b md:border-linen">
          <AnimatePresence initial={false}>
            {filtered.map((g) => (
              <motion.li
                key={g.id}
                layout="position"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
                exit={{ opacity: 0, x: -20, transition: { duration: 0.2 } }}
                className="border border-linen bg-paper px-4 py-3 md:grid md:grid-cols-[minmax(0,2fr)_minmax(0,1.1fr)_7.5rem_4.5rem_minmax(0,1.2fr)_7rem] md:items-center md:gap-4 md:border-0 md:bg-transparent md:px-4 md:py-3 md:transition-colors md:hover:bg-paper"
              >
                <div className="flex items-start justify-between gap-3 md:block">
                  <button type="button" onClick={() => setEditing(g)} aria-label={t('editLabel', { name: g.fullName })} className="min-h-11 min-w-0 flex-1 text-left md:min-h-0">
                    <span className="block truncate font-serif text-xl leading-tight font-medium hover:text-sage">
                      {g.fullName}
                      <span aria-hidden="true" className="ml-1.5 text-sm text-charcoal/50 md:hidden">
                        ›
                      </span>
                    </span>
                    <span className="block truncate text-xs text-charcoal/75">
                      {[g.guestType !== 'Adult' ? optionLabel(tOpt, 'guestType', g.guestType) : null, g.email, g.phone].filter(Boolean).join(' · ')}
                    </span>
                    {/* Phones: side, group and table on one line */}
                    <span className="mt-1 block truncate text-sm text-charcoal/80 md:hidden">
                      {[optionLabel(tOpt, 'guestSide', g.side), g.groupOrFamily, g.tableNumber ? t('tableN', { table: g.tableNumber }) : null].filter(Boolean).join(' · ')}
                    </span>
                  </button>
                  <RsvpSelect guest={g} onChange={(v) => changeRsvp(g, v)} className="md:hidden" />
                </div>
                <p className="hidden text-sm text-charcoal/80 md:block">
                  {[optionLabel(tOpt, 'guestSide', g.side), g.groupOrFamily].filter(Boolean).join(' · ') || <span className="text-charcoal/50">—</span>}
                </p>
                <RsvpSelect guest={g} onChange={(v) => changeRsvp(g, v)} className="hidden md:block" />
                <p className="hidden text-sm md:block">{g.tableNumber || <span className="text-charcoal/50">—</span>}</p>
                {(g.dietaryRestrictions || g.needsAccommodation) && (
                  <div className="mt-2 flex flex-wrap gap-1.5 md:mt-0">
                    {g.dietaryRestrictions && <span className="rounded-full border border-linen bg-white px-2.5 py-0.5 text-xs">{g.dietaryRestrictions}</span>}
                    {g.needsAccommodation && <span className="rounded-full border border-sage/40 bg-sage-soft px-2.5 py-0.5 text-xs text-sage-dark">{t('needsRoom')}</span>}
                  </div>
                )}
                {!(g.dietaryRestrictions || g.needsAccommodation) && <span className="hidden md:block" />}
                <div className="mt-2 flex justify-end gap-1 md:mt-0">
                  {g.slug && (
                    <button
                      type="button"
                      onClick={() => copyInviteLink(g)}
                      aria-label={t('copyLabel', { name: g.fullName })}
                      title={t('copyTitle')}
                      className="min-h-11 px-2 text-xs font-medium tracking-[0.12em] text-sage uppercase hover:text-gold"
                    >
                      {t('link')}
                    </button>
                  )}
                  <button type="button" onClick={() => setEditing(g)} tabIndex={-1} aria-hidden="true" className="hidden min-h-11 px-2 text-xs font-medium tracking-[0.12em] text-sage uppercase hover:text-gold md:inline-block">
                    {t('edit')}
                  </button>
                </div>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      )}

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        size="lg"
        title={editing === 'new' ? t('addTitle') : editing ? t('editTitle', { name: editing.fullName }) : ''}
        description={editing === 'new' ? t('addDescription') : undefined}
      >
        {editing !== null && (
          <GuestForm
            key={editing === 'new' ? 'new' : editing.id}
            weddingId={weddingId}
            guest={editing === 'new' ? null : editing}
            venues={venues}
            onSaved={(message, keepOpen) => {
              notify(message)
              if (!keepOpen) setEditing(null)
            }}
            onDelete={editing === 'new' ? undefined : () => remove(editing)}
          />
        )}
      </Modal>

      {/* Toast */}
      <div className="pointer-events-none fixed inset-x-0 bottom-24 z-[70] flex justify-center px-4 lg:bottom-8" aria-live="polite">
        <AnimatePresence>
          {toast && (
            <motion.p
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8 }}
              className={`pointer-events-auto px-5 py-3 text-sm shadow-lg ${toast.tone === 'ok' ? 'bg-charcoal text-ivory' : 'bg-red-800 text-white'}`}
            >
              {toast.tone === 'ok' ? '✓ ' : ''}
              {toast.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </>
  )
}

function RsvpSelect({ guest, onChange, className = '' }: { guest: GuestRow; onChange: (v: string) => void; className?: string }) {
  const t = useTranslations('Guests')
  const tOpt = useTranslations('Options')
  return (
    <select
      aria-label={t('rsvpFor', { name: guest.fullName })}
      value={guest.rsvpStatus}
      onChange={(e) => onChange(e.target.value)}
      className={`min-h-9 shrink-0 cursor-pointer border px-2.5 py-1 text-xs font-medium tracking-wide uppercase transition-colors ${RSVP_STYLE[guest.rsvpStatus] ?? ''} ${className}`}
    >
      {RSVP_STATUSES.map((s) => (
        <option key={s} value={s} className="bg-white text-charcoal normal-case">
          {optionLabel(tOpt, 'rsvpStatus', s)}
        </option>
      ))}
    </select>
  )
}

function GuestForm({
  weddingId,
  guest,
  venues,
  onSaved,
  onDelete,
}: {
  weddingId: number
  guest: GuestRow | null
  venues: Venue[]
  onSaved: (message: string, keepOpen: boolean) => void
  onDelete?: () => void
}) {
  const t = useTranslations('Guests')
  const [formKey, setFormKey] = useState(0)
  const [needsRoom, setNeedsRoom] = useState(guest?.needsAccommodation ?? false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [state, action] = useActionState(async (prev: FormState, formData: FormData) => {
    const result = await saveGuestAction(prev, formData)
    if (result.status === 'success') {
      const another = formData.get('intent') === 'another'
      onSaved(result.message, another)
      if (another) {
        setFormKey((k) => k + 1) // fresh, empty form for the next guest
        setNeedsRoom(false)
      }
    }
    return result
  }, { status: 'idle' } as FormState)
  const err = (k: string) => (state.status === 'error' ? state.fieldErrors?.[k]?.[0] : undefined)

  return (
    <form key={formKey} action={action} noValidate className="space-y-5">
      <input type="hidden" name="weddingId" value={weddingId} />
      {guest && <input type="hidden" name="id" value={guest.id} />}
      {state.status === 'error' && (
        <p role="alert" className="border border-red-800/30 bg-red-50 px-4 py-2 text-sm text-red-800">
          {state.message}
        </p>
      )}

      <Field name="fullName" label={t('fullName')} defaultValue={guest?.fullName} error={err('fullName')} autoComplete="off" data-autofocus autoFocus={formKey > 0} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="email" label={t('email')} type="email" inputMode="email" defaultValue={guest?.email} error={err('email')} />
        <Field name="phone" label={t('phone')} type="tel" inputMode="tel" defaultValue={guest?.phone} error={err('phone')} />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <Select name="side" label={t('side')} options={GUEST_SIDES} group="guestSide" defaultValue={guest?.side} placeholder="—" />
        <Select name="guestType" label={t('guestType')} options={GUEST_TYPES} group="guestType" defaultValue={guest?.guestType ?? 'Adult'} />
        <Select name="rsvpStatus" label={t('rsvp')} options={RSVP_STATUSES} group="rsvpStatus" defaultValue={guest?.rsvpStatus ?? 'Pending'} />
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <Field name="groupOrFamily" label={t('group')} placeholder={t('groupPlaceholder')} defaultValue={guest?.groupOrFamily} />
        <Field name="tableNumber" label={t('table')} defaultValue={guest?.tableNumber} />
      </div>
      <Field name="dietaryRestrictions" label={t('dietary')} placeholder={t('dietaryPlaceholder')} defaultValue={guest?.dietaryRestrictions} />

      <div className="border border-linen bg-white p-4">
        <label className="flex min-h-11 cursor-pointer items-center gap-3">
          <input type="checkbox" name="needsAccommodation" checked={needsRoom} onChange={(e) => setNeedsRoom(e.target.checked)} className="size-5 accent-sage" />
          <span className="text-sm font-medium">{t('needsAccommodation')}</span>
        </label>
        <AnimatePresence initial={false}>
          {needsRoom && venues.length > 0 && (
            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
              <div className="pt-3">
                <Select name="assignedHotel" label={t('hotel')} options={venues.map((v) => ({ value: String(v.id), label: v.name }))} defaultValue={guest?.assignedHotel ? String(guest.assignedHotel) : null} placeholder={t('hotelPlaceholder')} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <Field name="songRequest" label={t('song')} defaultValue={guest?.songRequest} />

      <div className="flex flex-col-reverse gap-3 border-t border-linen pt-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {onDelete &&
            (confirmDelete ? (
              <span className="flex items-center gap-2">
                <button type="button" onClick={onDelete} className="min-h-11 bg-red-800 px-4 text-xs tracking-[0.12em] text-white uppercase hover:bg-red-900">
                  {t('confirmRemove')}
                </button>
                <button type="button" onClick={() => setConfirmDelete(false)} className="min-h-11 px-3 text-sm hover:underline">
                  {t('cancel')}
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} className="min-h-11 text-xs font-medium tracking-[0.12em] text-red-800 uppercase hover:underline">
                {t('remove')}
              </button>
            ))}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row">
          {!guest && <Submit intent="another" label={t('saveAnother')} className={btnSecondary} />}
          <Submit intent="close" label={guest ? t('saveChanges') : t('save')} className={btnPrimary} />
        </div>
      </div>
    </form>
  )
}

function Submit({ intent, label, className }: { intent: string; label: string; className: string }) {
  const t = useTranslations('Guests')
  const { pending, data } = useFormStatus()
  const mine = pending && data?.get('intent') === intent
  return (
    <button type="submit" name="intent" value={intent} disabled={pending} className={className}>
      {mine ? t('saving') : label}
    </button>
  )
}

function Field({
  name,
  label,
  error,
  defaultValue,
  ...rest
}: { name: string; label: string; error?: string; defaultValue?: string | null; 'data-autofocus'?: boolean } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'defaultValue'>) {
  return (
    <div>
      <label htmlFor={`g-${name}`} className={labelCls}>
        {label}
      </label>
      <input id={`g-${name}`} name={name} defaultValue={defaultValue ?? ''} aria-invalid={error ? true : undefined} aria-describedby={error ? `g-${name}-err` : undefined} className={inputCls} {...rest} />
      {error && (
        <p id={`g-${name}-err`} className="mt-1 text-xs text-red-800">
          {error}
        </p>
      )}
    </div>
  )
}

function Select({
  name,
  label,
  options,
  group,
  defaultValue,
  placeholder,
}: {
  name: string
  label: string
  options: readonly string[] | { value: string; label: string }[]
  group?: OptionGroup
  defaultValue?: string | null
  placeholder?: string
}) {
  const tOpt = useTranslations('Options')
  return (
    <div>
      <label htmlFor={`g-${name}`} className={labelCls}>
        {label}
      </label>
      <select id={`g-${name}`} name={name} defaultValue={defaultValue ?? ''} className={inputCls}>
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (typeof o === 'string' ? <option key={o} value={o}>{group ? optionLabel(tOpt, group, o) : o}</option> : <option key={o.value} value={o.value}>{o.label}</option>))}
      </select>
    </div>
  )
}
