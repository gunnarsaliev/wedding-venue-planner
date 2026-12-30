'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useActionState, useDeferredValue, useEffect, useMemo, useOptimistic, useState, useTransition } from 'react'
import { useFormStatus } from 'react-dom'
import { useLocale, useTranslations } from 'next-intl'

import { EASE_OUT } from '@/components/motion'
import { celebrate } from '@/components/motion/Celebration'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { RepliesCard } from '@/components/ui/RepliesCard'
import { btnPrimary, btnSecondary, inputCls, labelCls } from '@/components/ui/styles'
import { getPathname, Link } from '@/i18n/navigation'
import { optionLabel, type OptionGroup } from '@/i18n/options'
import { GUEST_SIDES, GUEST_TYPES, RSVP_STATUSES } from '@/lib/constants'

import { deleteGuestAction, saveGuestAction, setGuestRsvpAction, type FormState } from '../manageActions'
import { MenuHeading, MenuOption, Popover } from '../tasks/task-ui'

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

/** The quick filters. Family and friends are read from the free-text group, in either language. */
const FILTERS = {
  all: () => true,
  bride: (g: GuestRow) => g.side === "Bride's Side",
  groom: (g: GuestRow) => g.side === "Groom's Side",
  family: (g: GuestRow) => /family|relative|семейств|фамил|роднин/i.test(g.groupOrFamily ?? ''),
  friends: (g: GuestRow) => /friend|приятел/i.test(g.groupOrFamily ?? ''),
} satisfies Record<string, (g: GuestRow) => boolean>

const RSVP_DOT: Record<string, string> = { Attending: 'bg-lime', Pending: 'bg-amber', Declined: 'bg-berry' }
const AVATAR_TONES = ['bg-[#f3e3d3]', 'bg-[#e4edd2]', 'bg-[#f4dbea]', 'bg-[#e2e6f2]', 'bg-[#f8eec4]']

const menuItem = 'flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm transition hover:bg-mist focus-visible:bg-mist focus-visible:outline-none disabled:opacity-50'

function Avatar({ guest, className = 'size-12 text-sm' }: { guest: GuestRow; className?: string }) {
  const initials = guest.fullName.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase()
  return (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full font-semibold text-charcoal/70 ${AVATAR_TONES[guest.id % AVATAR_TONES.length]} ${className}`}>
      {initials}
    </span>
  )
}

export function GuestManager({ weddingId, weddingSlug, guests, venues }: { weddingId: number; weddingSlug: string; guests: GuestRow[]; venues: Venue[] }) {
  const t = useTranslations('Guests')
  const tOpt = useTranslations('Options')
  const locale = useLocale()
  const [query, setQuery] = useState('')
  const search = useDeferredValue(query.trim().toLowerCase())
  const [filter, setFilter] = useState<keyof typeof FILTERS>('all')
  const [rsvp, setRsvp] = useState<Rsvp | ''>('')
  const [sort, setSort] = useState<keyof typeof SORTS>('name')
  const [open, setOpen] = useState<{ id: number; editing: boolean } | 'new' | null>(null)
  const [toast, setToast] = useState<{ id: number; text: string; tone: 'ok' | 'error' } | null>(null)
  const [, startTransition] = useTransition()

  type Patch = { type: 'rsvp'; id: number; rsvpStatus: string } | { type: 'delete'; id: number }
  const [list, patch] = useOptimistic(guests, (state, p: Patch) =>
    p.type === 'delete' ? state.filter((g) => g.id !== p.id) : state.map((g) => (g.id === p.id ? { ...g, rsvpStatus: p.rsvpStatus } : g)),
  )
  // Looked up by id, so the open guest follows edits and RSVP changes
  const current = open && open !== 'new' ? (list.find((g) => g.id === open.id) ?? null) : null
  const editing = open === 'new' || Boolean(open && open.editing)

  // Toasts disappear on their own
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(timer)
  }, [toast])
  const notify = (text: string, tone: 'ok' | 'error' = 'ok') => setToast((prev) => ({ id: (prev?.id ?? 0) + 1, text, tone }))

  const copyLink = async (path: string, done: string) => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${getPathname({ href: path, locale })}`)
      notify(done)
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
            FILTERS[filter](g) &&
            (!rsvp || g.rsvpStatus === rsvp) &&
            (!search || [g.fullName, g.email, g.groupOrFamily, g.tableNumber, g.dietaryRestrictions].some((v) => v?.toLowerCase().includes(search))),
        )
        .sort(SORTS[sort].fn),
    [list, filter, rsvp, search, sort],
  )

  const changeRsvp = (g: GuestRow, rsvpStatus: string) =>
    startTransition(async () => {
      patch({ type: 'rsvp', id: g.id, rsvpStatus })
      const res = await setGuestRsvpAction(weddingId, g.id, rsvpStatus)
      if (!res.ok) notify(res.error, 'error')
      else if (rsvpStatus === 'Attending' && g.rsvpStatus !== 'Attending') celebrate({ guest: g.fullName })
    })

  const remove = (g: GuestRow) =>
    startTransition(async () => {
      setOpen(null)
      patch({ type: 'delete', id: g.id })
      const res = await deleteGuestAction(weddingId, g.id)
      notify(res.ok ? t('removed', { name: g.fullName }) : res.error, res.ok ? 'ok' : 'error')
    })

  const exportCsv = () => {
    const cols: (keyof GuestRow)[] = ['fullName', 'side', 'groupOrFamily', 'guestType', 'rsvpStatus', 'tableNumber', 'dietaryRestrictions', 'needsAccommodation', 'email', 'phone', 'songRequest']
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
    const csv = [cols.join(','), ...filtered.map((g) => cols.map((c) => esc(g[c])).join(','))].join('\n')
    const url = URL.createObjectURL(new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `${weddingSlug}-guests.csv` })
    a.click()
    URL.revokeObjectURL(url)
  }

  const menu = (close: () => void) => {
    const run = (action: () => void) => () => {
      close()
      action()
    }
    return (
      <>
        <button type="button" className={menuItem} onClick={run(() => setOpen('new'))}>
          <Icon name="userPlus" />
          {t('addGuest')}
        </button>
        <button type="button" className={menuItem} onClick={run(() => copyLink(`/rsvp/${weddingSlug}`, t('publicCopied')))}>
          <Icon name="link" />
          {t('copyRsvpLink')}
        </button>
        <button type="button" className={menuItem} disabled={filtered.length === 0} onClick={run(exportCsv)}>
          <Icon name="fileText" />
          {t('exportCsv')}
        </button>
        <Link href="/dashboard/seating" className={menuItem}>
          <Icon name="chair" />
          {t('seatingLink')}
        </Link>
        <Link href="/dashboard/gifts" className={menuItem}>
          <Icon name="gift" />
          {t('giftsLink')}
        </Link>
        <MenuHeading>{t('rsvp')}</MenuHeading>
        {(['', ...RSVP_STATUSES] as const).map((value) => (
          <MenuOption key={value} multi={false} selected={rsvp === value} onClick={run(() => setRsvp(value))}>
            {value ? t(`status.${value}`) : t('all')}
          </MenuOption>
        ))}
        <MenuHeading>{t('sortLabel')}</MenuHeading>
        {(Object.keys(SORTS) as (keyof typeof SORTS)[]).map((key) => (
          <MenuOption key={key} multi={false} selected={sort === key} onClick={run(() => setSort(key))}>
            {t(SORTS[key].label)}
          </MenuOption>
        ))}
        <p className="px-2 pt-3 pb-1 text-xs text-charcoal/65">{t('needs', { dietary: counts.dietary, accommodation: counts.accommodation })}</p>
      </>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <RepliesCard yes={counts.Attending} waiting={counts.Pending} declined={counts.Declined} total={counts.total} />

      <div className="mt-4 flex items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">{t('search')}</span>
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-lg text-charcoal/50" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('searchCount', { count: list.length })}
            className="min-h-13 w-full rounded-full bg-mist pr-4 pl-13 text-base placeholder:text-charcoal/50 focus:ring-3 focus:ring-gold/20 focus:outline-none"
          />
        </label>
        <Popover
          label={t('more')}
          button={<Icon name="dotsVertical" />}
          buttonClassName="flex size-13 shrink-0 items-center justify-center rounded-full bg-mist text-xl transition hover:bg-linen"
          align="end"
          panelClassName="w-64"
        >
          {menu}
        </Popover>
      </div>

      <div className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:gap-2 sm:px-0" role="group" aria-label={t('filterLabel')}>
        {(Object.keys(FILTERS) as (keyof typeof FILTERS)[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={`min-h-11 shrink-0 rounded-full px-3.5 text-sm font-medium sm:px-5 transition-colors ${filter === key ? 'bg-charcoal text-white' : 'bg-mist hover:bg-linen'}`}
          >
            {t(`filters.${key}`)}
          </button>
        ))}
      </div>

      {/* The reply filter lives in the menu, so say when it is on */}
      {rsvp && (
        <button type="button" onClick={() => setRsvp('')} className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-full border border-linen px-3 text-xs font-medium">
          <span aria-hidden="true" className={`size-2 rounded-full ${RSVP_DOT[rsvp]}`} />
          {t(`status.${rsvp}`)}
          <Icon name="x" />
        </button>
      )}

      {list.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-charcoal/20 px-6 py-14 text-center">
          <p className="text-xl font-medium">{t('emptyTitle')}</p>
          <p className="mt-2 text-sm text-charcoal/70">{t('emptyBody')}</p>
          <button type="button" onClick={() => setOpen('new')} className={`${btnPrimary} mt-6`}>
            {t('addFirst')}
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <p className="mt-4 py-10 text-center text-sm text-charcoal/70">{t('noMatch')}</p>
      ) : (
        <motion.ul layout className="mt-4 rounded-3xl border border-linen p-2">
          <AnimatePresence initial={false}>
            {filtered.map((g) => (
              <motion.li
                key={g.id}
                layout="position"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE_OUT } }}
                exit={{ opacity: 0, x: -20, transition: { duration: 0.2 } }}
              >
                <button type="button" onClick={() => setOpen({ id: g.id, editing: false })} className="flex w-full items-center gap-3 rounded-2xl p-2 text-left transition-colors hover:bg-mist">
                  <Avatar guest={g} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-medium">{g.fullName}</span>
                    <span className="block truncate text-sm text-charcoal/65">
                      {[g.groupOrFamily || optionLabel(tOpt, 'guestSide', g.side), g.tableNumber ? t('tableN', { table: g.tableNumber }) : null].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 rounded-full bg-mist px-3 py-1.5 text-xs font-medium">
                    <span aria-hidden="true" className={`size-2 rounded-full ${RSVP_DOT[g.rsvpStatus]}`} />
                    {t(`status.${g.rsvpStatus as Rsvp}`)}
                  </span>
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </motion.ul>
      )}
      {filtered.length !== list.length && filtered.length > 0 && (
        <p className="mt-2 text-center text-xs text-charcoal/65" aria-live="polite">
          {t('showing', { shown: filtered.length, total: list.length })}
        </p>
      )}

      <Modal
        open={open === 'new' || current !== null}
        onClose={() => setOpen(null)}
        size="lg"
        fullScreenOnPhones
        title={open === 'new' ? t('addTitle') : current ? (editing ? t('editTitle', { name: current.fullName }) : t('detailsTitle')) : ''}
        description={open === 'new' ? t('addDescription') : undefined}
      >
        {open === 'new' || (current && editing) ? (
          <GuestForm
            key={current?.id ?? 'new'}
            weddingId={weddingId}
            guest={current}
            venues={venues}
            onSaved={(message, keepOpen) => {
              notify(message)
              if (!keepOpen) setOpen(current ? { id: current.id, editing: false } : null)
            }}
          />
        ) : current ? (
          <GuestDetails
            key={current.id}
            guest={current}
            hotel={venues.find((v) => v.id === current.assignedHotel)?.name ?? null}
            onRsvp={(value) => changeRsvp(current, value)}
            onEdit={() => setOpen({ id: current.id, editing: true })}
            onDelete={() => remove(current)}
            onCopyLink={current.slug ? () => copyLink(`/rsvp/${weddingSlug}/${current.slug}`, t('copied', { name: current.fullName })) : undefined}
          />
        ) : null}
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
              className={`pointer-events-auto rounded-full px-5 py-3 text-sm shadow-lg ${toast.tone === 'ok' ? 'bg-charcoal text-white' : 'bg-red-800 text-white'}`}
            >
              {toast.tone === 'ok' ? '✓ ' : ''}
              {toast.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

/** Everything recorded about one guest, with the actions for them. */
function GuestDetails({
  guest,
  hotel,
  onRsvp,
  onEdit,
  onDelete,
  onCopyLink,
}: {
  guest: GuestRow
  hotel: string | null
  onRsvp: (value: string) => void
  onEdit: () => void
  onDelete: () => void
  onCopyLink?: () => void
}) {
  const t = useTranslations('Guests')
  const tOpt = useTranslations('Options')
  const [confirmDelete, setConfirmDelete] = useState(false)

  const rows: [IconName, string, React.ReactNode][] = [
    ['usersThree', t('side'), optionLabel(tOpt, 'guestSide', guest.side)],
    ['heart', t('group'), guest.groupOrFamily],
    ['user', t('guestType'), optionLabel(tOpt, 'guestType', guest.guestType)],
    ['chair', t('table'), guest.tableNumber],
    ['envelope', t('email'), guest.email && <a href={`mailto:${guest.email}`} className="underline underline-offset-4">{guest.email}</a>],
    ['chat', t('phone'), guest.phone && <a href={`tel:${guest.phone}`} className="underline underline-offset-4">{guest.phone}</a>],
    ['cake', t('dietary'), guest.dietaryRestrictions],
    ['bed', t('needsAccommodation'), guest.needsAccommodation ? t('yes') : t('no')],
    ...(guest.needsAccommodation ? ([['buildings', t('hotel'), hotel]] as [IconName, string, React.ReactNode][]) : []),
    ['music', t('song'), guest.songRequest],
  ]

  return (
    <div>
      <div className="flex flex-col items-center text-center">
        <Avatar guest={guest} className="size-20 text-2xl" />
        <p className="mt-3 text-2xl font-semibold break-words">{guest.fullName}</p>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2" role="group" aria-label={t('rsvpFor', { name: guest.fullName })}>
        {RSVP_STATUSES.map((value) => {
          const on = guest.rsvpStatus === value
          return (
            <button
              key={value}
              type="button"
              aria-pressed={on}
              onClick={() => onRsvp(value)}
              className={`flex min-h-11 items-center justify-center gap-2 rounded-full text-sm font-medium transition-colors ${on ? 'bg-charcoal text-white' : 'bg-mist hover:bg-linen'}`}
            >
              <span aria-hidden="true" className={`size-2 rounded-full ${RSVP_DOT[value]}`} />
              {t(`status.${value}`)}
            </button>
          )
        })}
      </div>

      <dl className="mt-5 divide-y divide-linen rounded-3xl border border-linen px-4">
        {rows.map(([icon, label, value]) => (
          <div key={label} className="flex items-center gap-3 py-3">
            <Icon name={icon} className="text-xl text-charcoal/45" />
            <dt className="shrink-0 text-sm text-charcoal/65">{label}</dt>
            <dd className="min-w-0 flex-1 text-right text-sm font-medium break-words">{value || <span className="text-charcoal/40">—</span>}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {onCopyLink && (
          <button type="button" onClick={onCopyLink} className={btnSecondary}>
            <Icon name="link" />
            {t('copyTitle')}
          </button>
        )}
        <button type="button" onClick={onEdit} className={btnPrimary}>
          <Icon name="pencil" />
          {t('edit')}
        </button>
      </div>

      <div className="mt-3 flex justify-center">
        {confirmDelete ? (
          <span className="flex items-center gap-2">
            <button type="button" onClick={onDelete} className="min-h-11 rounded-full bg-red-800 px-5 text-sm font-medium text-white hover:bg-red-900">
              {t('confirmRemove')}
            </button>
            <button type="button" onClick={() => setConfirmDelete(false)} className="min-h-11 px-3 text-sm hover:underline">
              {t('cancel')}
            </button>
          </span>
        ) : (
          <button type="button" onClick={() => setConfirmDelete(true)} className="min-h-11 px-3 text-sm font-medium text-red-800 hover:underline">
            {t('remove')}
          </button>
        )}
      </div>
    </div>
  )
}

function GuestForm({
  weddingId,
  guest,
  venues,
  onSaved,
}: {
  weddingId: number
  guest: GuestRow | null
  venues: Venue[]
  onSaved: (message: string, keepOpen: boolean) => void
}) {
  const t = useTranslations('Guests')
  const [formKey, setFormKey] = useState(0)
  const [needsRoom, setNeedsRoom] = useState(guest?.needsAccommodation ?? false)
  const [state, action] = useActionState(async (prev: FormState, formData: FormData) => {
    const result = await saveGuestAction(prev, formData)
    if (result.status === 'success') {
      const another = formData.get('intent') === 'another'
      onSaved(result.message, another)
      if (guest && guest.rsvpStatus !== 'Attending' && formData.get('rsvpStatus') === 'Attending') {
        celebrate({ guest: String(formData.get('fullName') || guest.fullName) })
      }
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

      <div className="rounded-2xl border border-linen p-4">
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

      <div className="flex justify-end border-t border-linen pt-5">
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
