'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useId, useRef, useState, useTransition } from 'react'

import { Icon } from '@/components/ui/Icon'
import { btnPrimary, cardCls, eyebrowCls, inputCls, labelCls } from '@/components/ui/styles'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { MAX_GIFT_QUANTITY } from '@/lib/gifts/logic'
import type { GiftView, ReservationView } from '@/lib/gifts/service'

import {
  deleteGiftAction,
  previewLinkAction,
  removeReservationAction,
  reorderGiftsAction,
  saveGiftAction,
  saveGiftSettingsAction,
  setGiftFlagAction,
  setThankedAction,
  type GiftInput,
} from './actions'

export type GiftSettings = { enabled: boolean; surprise: boolean; note: string; paymentDetails: string }

const EMPTY_GIFT: GiftInput = { kind: 'item', title: '', description: '', url: '', imageUrl: '', price: null, quantity: 1, goal: null, priority: 'niceToHave', hidden: false }

const toInput = (g: GiftView): GiftInput => ({
  kind: g.kind,
  title: g.title,
  description: g.description ?? '',
  url: g.url ?? '',
  imageUrl: g.imageUrl ?? '',
  price: g.price,
  quantity: g.quantity,
  goal: g.goal,
  priority: g.priority,
  hidden: g.hidden,
})

const smallBtn = 'inline-flex min-h-9 items-center gap-1.5 border border-linen bg-white px-3 text-[11px] tracking-[0.12em] uppercase transition-colors hover:border-gold/60 disabled:opacity-50'

export function GiftManager({
  weddingId,
  currency,
  shareUrl,
  initialGifts,
  initialReservations,
  initialSettings,
}: {
  weddingId: number
  currency: string
  shareUrl: string | null
  initialGifts: GiftView[]
  initialReservations: ReservationView[]
  initialSettings: GiftSettings
}) {
  const t = useTranslations('Gifts')
  const locale = useLocale() as Locale
  const [gifts, setGifts] = useState(initialGifts)
  const [reservations, setReservations] = useState(initialReservations)
  const [settings, setSettings] = useState(initialSettings)
  const [editing, setEditing] = useState<{ id?: number; gift: GiftInput } | null>(null)
  const [toast, setToast] = useState<{ id: number; text: string; error?: boolean } | null>(null)
  const toastId = useRef(0)
  const [pending, startTransition] = useTransition()

  const money = (n: number) => new Intl.NumberFormat(INTL_LOCALE[locale], { style: 'currency', currency, maximumFractionDigits: n % 1 ? 2 : 0 }).format(n)
  const notify = (text: string, error = false) => setToast({ id: ++toastId.current, text, error })
  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), 3500)
    return () => clearTimeout(timer)
  }, [toast])

  const items = gifts.filter((g) => g.kind === 'item')
  const funds = gifts.filter((g) => g.kind === 'fund')
  const unitsWanted = items.reduce((n, g) => n + g.quantity, 0)
  const unitsTaken = items.reduce((n, g) => n + Math.min(g.quantity, g.progress.taken), 0)
  const pledged = funds.reduce((n, g) => n + g.progress.taken, 0)

  /** Optimistic local change, rolled back if the server says no. */
  const mutate = (apply: () => void, rollback: () => void, call: () => Promise<{ ok: true } | { ok: false; error: string }>, done?: string) => {
    apply()
    startTransition(async () => {
      const res = await call()
      if (!res.ok) {
        rollback()
        notify(res.error, true)
      } else if (done) notify(done)
    })
  }

  const setFlag = (gift: GiftView, flag: 'received' | 'hidden') => {
    const before = gifts
    mutate(
      () => setGifts((gs) => gs.map((g) => (g.id === gift.id ? { ...g, [flag]: !g[flag] } : g))),
      () => setGifts(before),
      () => setGiftFlagAction({ weddingId, giftId: gift.id, flag, value: !gift[flag] }),
    )
  }

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir
    if (target < 0 || target >= gifts.length) return
    const before = gifts
    const next = [...gifts]
    ;[next[index], next[target]] = [next[target]!, next[index]!]
    mutate(
      () => setGifts(next),
      () => setGifts(before),
      () => reorderGiftsAction({ weddingId, ids: next.map((g) => g.id) }),
    )
  }

  const remove = (gift: GiftView) => {
    const taken = reservations.filter((r) => r.giftId === gift.id).length
    if (!window.confirm(taken ? t('confirmDeleteReserved', { title: gift.title, count: taken }) : t('confirmDelete', { title: gift.title }))) return
    const before = { gifts, reservations }
    mutate(
      () => {
        setGifts((gs) => gs.filter((g) => g.id !== gift.id))
        setReservations((rs) => rs.filter((r) => r.giftId !== gift.id))
      },
      () => {
        setGifts(before.gifts)
        setReservations(before.reservations)
      },
      () => deleteGiftAction({ weddingId, giftId: gift.id }),
      t('deleted'),
    )
  }

  const toggleThanked = (r: ReservationView) => {
    const before = reservations
    mutate(
      () => setReservations((rs) => rs.map((x) => (x.id === r.id ? { ...x, thanked: !x.thanked } : x))),
      () => setReservations(before),
      () => setThankedAction({ weddingId, reservationId: r.id, thanked: !r.thanked }),
    )
  }

  const freeReservation = (r: ReservationView, gift: GiftView) => {
    if (!window.confirm(t('confirmFree', { title: gift.title }))) return
    startTransition(async () => {
      const res = await removeReservationAction({ weddingId, reservationId: r.id })
      if (!res.ok) return notify(res.error, true)
      setGifts(res.gifts)
      setReservations(res.reservations)
      notify(t('freed'))
    })
  }

  return (
    <div className="pb-24">
      {/* Summary */}
      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Stat label={t('stats.gifts')} value={String(gifts.length)} hint={t('stats.giftsHint', { items: items.length, funds: funds.length })} />
        <Stat label={t('stats.reserved')} value={`${unitsTaken} / ${unitsWanted}`} hint={t('stats.reservedHint')} percent={unitsWanted ? (unitsTaken / unitsWanted) * 100 : 0} />
        <Stat label={t('stats.pledged')} value={money(pledged)} hint={t('stats.pledgedHint', { count: funds.length })} />
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        {/* Gift list */}
        <section aria-labelledby="list-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="list-heading" className="font-serif text-2xl">
              {t('listTitle')}
            </h2>
            <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
              <button type="button" onClick={() => setEditing({ gift: { ...EMPTY_GIFT, kind: 'fund', goal: 0 } })} className={`${smallBtn} justify-center`}>
                <Icon name="piggyBank" />
                {t('addFund')}
              </button>
              <button type="button" onClick={() => setEditing({ gift: EMPTY_GIFT })} className={`${btnPrimary} inline-flex items-center justify-center gap-2 !px-4`}>
                <Icon name="plus" />
                {t('addGift')}
              </button>
            </div>
          </div>

          {gifts.length === 0 ? (
            <div className={`${cardCls} mt-5 px-6 py-12 text-center`}>
              <Icon name="heart" className="mx-auto text-4xl text-gold" />
              <p className="mt-4 font-serif text-2xl">{t('emptyTitle')}</p>
              <p className="mx-auto mt-2 max-w-md text-sm text-charcoal/70">{t('emptyBody')}</p>
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {(['honeymoon', 'home', 'kitchen'] as const).map((idea) => (
                  <button
                    key={idea}
                    type="button"
                    onClick={() =>
                      setEditing({
                        gift: idea === 'kitchen' ? { ...EMPTY_GIFT, title: t(`ideas.${idea}`) } : { ...EMPTY_GIFT, kind: 'fund', goal: 0, title: t(`ideas.${idea}`) },
                      })
                    }
                    className={smallBtn}
                  >
                    <Icon name={idea === 'honeymoon' ? 'airplane' : idea === 'home' ? 'house' : 'heart'} />
                    {t(`ideas.${idea}`)}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <ul className="mt-5 space-y-3">
              <AnimatePresence initial={false}>
                {gifts.map((gift, i) => (
                  <motion.li key={gift.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
                    <GiftRow
                      gift={gift}
                      reservations={reservations.filter((r) => r.giftId === gift.id)}
                      surprise={settings.surprise}
                      money={money}
                      first={i === 0}
                      last={i === gifts.length - 1}
                      busy={pending}
                      onEdit={() => setEditing({ id: gift.id, gift: toInput(gift) })}
                      onMove={(dir) => move(i, dir)}
                      onFlag={(flag) => setFlag(gift, flag)}
                      onDelete={() => remove(gift)}
                      onThanked={toggleThanked}
                      onFree={(r) => freeReservation(r, gift)}
                    />
                  </motion.li>
                ))}
              </AnimatePresence>
            </ul>
          )}
        </section>

        {/* Settings + share */}
        <SettingsPanel
          weddingId={weddingId}
          settings={settings}
          shareUrl={shareUrl}
          onSaved={(next, data) => {
            setSettings(next)
            setGifts(data.gifts)
            setReservations(data.reservations)
            notify(t('settingsSaved'))
          }}
          onError={(text) => notify(text, true)}
        />
      </div>

      <AnimatePresence>
        {editing && (
          <GiftEditor
            key={editing.id ?? 'new'}
            weddingId={weddingId}
            giftId={editing.id}
            initial={editing.gift}
            currency={currency}
            onClose={() => setEditing(null)}
            onSaved={(data) => {
              setGifts(data.gifts)
              setReservations(data.reservations)
              notify(editing.id ? t('saved') : t('added'))
              setEditing(null)
            }}
          />
        )}
      </AnimatePresence>

      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-24 z-50 flex justify-center px-4 lg:bottom-8">
        <AnimatePresence>
          {toast && (
            <motion.p
              key={toast.id}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className={`pointer-events-auto flex items-center gap-2 px-4 py-2.5 text-sm shadow-lg ${toast.error ? 'bg-red-800 text-white' : 'bg-charcoal text-ivory'}`}
            >
              <Icon name={toast.error ? 'warning' : 'checkCircle'} />
              {toast.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function Stat({ label, value, hint, percent }: { label: string; value: string; hint: string; percent?: number }) {
  return (
    <div className={`${cardCls} px-5 py-4`}>
      <p className={eyebrowCls}>{label}</p>
      <p className="mt-1 font-serif text-3xl tabular-nums">{value}</p>
      {percent !== undefined && (
        <div className="mt-2 h-1 bg-linen">
          <motion.div className="h-full bg-gold" initial={{ width: 0 }} animate={{ width: `${Math.min(100, percent)}%` }} transition={{ duration: 0.6 }} />
        </div>
      )}
      <p className="mt-1.5 text-xs text-charcoal/65">{hint}</p>
    </div>
  )
}

function GiftRow({
  gift,
  reservations,
  surprise,
  money,
  first,
  last,
  busy,
  onEdit,
  onMove,
  onFlag,
  onDelete,
  onThanked,
  onFree,
}: {
  gift: GiftView
  reservations: ReservationView[]
  surprise: boolean
  money: (n: number) => string
  first: boolean
  last: boolean
  busy: boolean
  onEdit: () => void
  onMove: (dir: -1 | 1) => void
  onFlag: (flag: 'received' | 'hidden') => void
  onDelete: () => void
  onThanked: (r: ReservationView) => void
  onFree: (r: ReservationView) => void
}) {
  const t = useTranslations('Gifts')
  const [open, setOpen] = useState(false)
  const isFund = gift.kind === 'fund'
  const { progress } = gift
  const status = isFund
    ? gift.goal
      ? t('fundProgress', { raised: money(progress.taken), goal: money(gift.goal) })
      : t('fundOpen', { raised: money(progress.taken) })
    : t('itemProgress', { taken: Math.min(progress.taken, gift.quantity), total: gift.quantity })
  const iconBtn = 'inline-flex size-9 items-center justify-center text-charcoal/60 transition-colors hover:bg-linen/60 hover:text-charcoal disabled:opacity-30'

  return (
    <article className={`${cardCls} ${gift.hidden ? 'opacity-70' : ''}`}>
      <div className="flex gap-4 p-4">
        <div className="size-20 shrink-0 overflow-hidden bg-linen/60">
          {gift.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- external shop images
            <img src={gift.imageUrl} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />
          ) : (
            <span className="flex size-full items-center justify-center text-2xl text-gold/60">
              <Icon name={isFund ? 'piggyBank' : 'heart'} />
            </span>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <h3 className="truncate font-serif text-xl">{gift.title}</h3>
            {isFund && <Chip>{t('fund')}</Chip>}
            {gift.priority === 'mustHave' && <Chip tone="gold">{t('mostWanted')}</Chip>}
            {gift.hidden && <Chip>{t('hiddenChip')}</Chip>}
            {gift.received && <Chip tone="sage">{t('receivedChip')}</Chip>}
          </div>
          <p className="mt-0.5 text-sm text-charcoal/70">
            {!isFund && gift.price != null && <span className="tabular-nums">{money(gift.price)} · </span>}
            {status}
            {!isFund && progress.purchased > 0 && <span className="text-sage-dark"> · {t('boughtCount', { count: progress.purchased })}</span>}
          </p>
          <div className="mt-2 h-1 max-w-xs bg-linen">
            <div className={`h-full transition-[width] duration-500 ${progress.complete ? 'bg-sage' : 'bg-gold'}`} style={{ width: `${isFund && !gift.goal ? (progress.taken ? 100 : 0) : progress.percent}%` }} />
          </div>
          {gift.url && (
            <a href={gift.url} target="_blank" rel="noopener noreferrer" className="mt-1.5 inline-flex max-w-full items-center gap-1 truncate text-xs text-sage underline decoration-gold/40 underline-offset-4 hover:text-gold">
              <Icon name="link" className="shrink-0" />
              <span className="truncate">{gift.url.replace(/^https?:\/\/(www\.)?/, '')}</span>
            </a>
          )}
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1 sm:flex-row sm:items-start">
          <button type="button" onClick={() => onMove(-1)} disabled={first || busy} aria-label={t('moveUp')} className={iconBtn}>
            <Icon name="arrowUp" />
          </button>
          <button type="button" onClick={() => onMove(1)} disabled={last || busy} aria-label={t('moveDown')} className={iconBtn}>
            <Icon name="arrowUp" className="rotate-180" />
          </button>
          <button type="button" onClick={onEdit} aria-label={t('edit', { title: gift.title })} className={iconBtn}>
            <Icon name="pencil" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-linen px-4 py-2.5 text-xs">
        <button type="button" onClick={() => setOpen((o) => !o)} aria-expanded={open} disabled={!reservations.length} className="inline-flex items-center gap-1.5 font-medium tracking-[0.1em] uppercase hover:text-sage disabled:text-charcoal/40">
          <Icon name="users" />
          {isFund ? t('pledgesCount', { count: reservations.length }) : t('reservationsCount', { count: reservations.length })}
          {reservations.length > 0 && <Icon name="arrowRight" className={`transition-transform ${open ? 'rotate-90' : ''}`} />}
        </button>
        <label className="ml-auto inline-flex cursor-pointer items-center gap-1.5">
          <input type="checkbox" checked={gift.received} onChange={() => onFlag('received')} className="accent-sage" />
          {t('received')}
        </label>
        <label className="inline-flex cursor-pointer items-center gap-1.5">
          <input type="checkbox" checked={gift.hidden} onChange={() => onFlag('hidden')} className="accent-charcoal" />
          {t('hide')}
        </label>
        <button type="button" onClick={onDelete} className="inline-flex items-center gap-1 text-red-800/80 hover:text-red-800">
          <Icon name="trash" />
          {t('delete')}
        </button>
      </div>

      <AnimatePresence initial={false}>
        {open && reservations.length > 0 && (
          <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-t border-linen bg-ivory/60">
            {surprise && <li className="px-4 pt-3 text-xs text-charcoal/65 italic">{t('surpriseHint')}</li>}
            {reservations.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start gap-x-4 gap-y-1 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">
                    {r.name ?? t('aGuest')}
                    {r.fromGuestList && !surprise && <span className="ml-2 text-[10px] tracking-[0.12em] text-sage uppercase">{t('onGuestList')}</span>}
                  </p>
                  <p className="text-xs text-charcoal/65">
                    {isFund ? money(r.amount ?? 0) : t('units', { count: r.quantity })} · {r.status === 'purchased' ? t('statusBought') : t('statusReserved')}
                    {r.email && <> · {r.email}</>}
                  </p>
                  {r.message && <p className="mt-1 font-serif text-[15px] italic">“{r.message}”</p>}
                </div>
                <div className="flex items-center gap-3 text-xs">
                  {!surprise && (
                    <label className="inline-flex cursor-pointer items-center gap-1.5">
                      <input type="checkbox" checked={r.thanked} onChange={() => onThanked(r)} className="accent-sage" />
                      {t('thanked')}
                    </label>
                  )}
                  <button type="button" onClick={() => onFree(r)} className="text-charcoal/60 underline hover:text-red-800">
                    {t('free')}
                  </button>
                </div>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </article>
  )
}

function Chip({ children, tone }: { children: React.ReactNode; tone?: 'gold' | 'sage' }) {
  const cls = tone === 'gold' ? 'bg-gold/15 text-[#8a6d2f]' : tone === 'sage' ? 'bg-sage-soft text-sage-dark' : 'bg-linen text-charcoal/70'
  return <span className={`px-2 py-0.5 text-[10px] tracking-[0.12em] uppercase ${cls}`}>{children}</span>
}

function SettingsPanel({
  weddingId,
  settings,
  shareUrl,
  onSaved,
  onError,
}: {
  weddingId: number
  settings: GiftSettings
  shareUrl: string | null
  onSaved: (s: GiftSettings, data: { gifts: GiftView[]; reservations: ReservationView[] }) => void
  onError: (text: string) => void
}) {
  const t = useTranslations('Gifts')
  const [draft, setDraft] = useState(settings)
  const [saving, startSaving] = useTransition()
  const [copied, setCopied] = useState(false)
  const dirty = JSON.stringify(draft) !== JSON.stringify(settings)
  const ids = useId()

  const save = (next: GiftSettings) =>
    startSaving(async () => {
      const res = await saveGiftSettingsAction({ weddingId, settings: next })
      if (!res.ok) return onError(res.error)
      onSaved(next, res)
    })

  return (
    <aside className={`${cardCls} p-5 lg:sticky lg:top-6`} aria-labelledby={`${ids}-h`}>
      <h2 id={`${ids}-h`} className="font-serif text-2xl">
        {t('settingsTitle')}
      </h2>

      <Toggle
        checked={draft.enabled}
        onChange={(enabled) => {
          const next = { ...draft, enabled }
          setDraft(next)
          save({ ...settings, enabled })
        }}
        label={t('showToGuests')}
        hint={draft.enabled ? t('showToGuestsOn') : t('showToGuestsOff')}
      />
      <Toggle
        checked={draft.surprise}
        onChange={(surprise) => {
          const next = { ...draft, surprise }
          setDraft(next)
          save({ ...settings, surprise })
        }}
        label={t('surprise')}
        hint={draft.surprise ? t('surpriseOn') : t('surpriseOff')}
      />

      {shareUrl && (
        <div className="mt-5 border-t border-linen pt-4">
          <p className={labelCls}>{t('shareLink')}</p>
          <div className="mt-1.5 flex">
            <input readOnly value={shareUrl} onFocus={(e) => e.currentTarget.select()} className={`${inputCls} min-w-0 flex-1 text-xs`} aria-label={t('shareLink')} />
            <button
              type="button"
              onClick={async () => {
                await navigator.clipboard.writeText(shareUrl)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
              className="inline-flex shrink-0 items-center gap-1 border border-l-0 border-linen bg-white px-3 text-xs hover:text-sage"
            >
              <Icon name={copied ? 'check' : 'clipboard'} />
              {copied ? t('copied') : t('copy')}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-charcoal/65">{draft.enabled ? t('shareHint') : t('shareHintOff')}</p>
          {settings.enabled && (
            <a href={shareUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1 text-xs text-sage underline hover:text-gold">
              {t('preview')}
              <Icon name="arrowRight" className="-rotate-45" />
            </a>
          )}
        </div>
      )}

      <form
        className="mt-5 space-y-4 border-t border-linen pt-4"
        onSubmit={(e) => {
          e.preventDefault()
          save(draft)
        }}
      >
        <div>
          <label htmlFor={`${ids}-note`} className={labelCls}>
            {t('note')}
          </label>
          <textarea id={`${ids}-note`} rows={3} maxLength={1000} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder={t('notePlaceholder')} className={`${inputCls} mt-1.5 resize-y text-sm`} />
        </div>
        <div>
          <label htmlFor={`${ids}-pay`} className={labelCls}>
            {t('paymentDetails')}
          </label>
          <textarea id={`${ids}-pay`} rows={3} maxLength={600} value={draft.paymentDetails} onChange={(e) => setDraft({ ...draft, paymentDetails: e.target.value })} placeholder={t('paymentPlaceholder')} className={`${inputCls} mt-1.5 resize-y font-mono text-xs`} />
          <p className="mt-1 text-xs text-charcoal/65">{t('paymentHint')}</p>
        </div>
        <button type="submit" disabled={!dirty || saving} className={`${btnPrimary} w-full disabled:opacity-50`}>
          {saving ? t('saving') : t('saveSettings')}
        </button>
      </form>
    </aside>
  )
}

function Toggle({ checked, onChange, label, hint }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="mt-4 flex cursor-pointer items-start gap-3">
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className="h-6 w-11 rounded-full bg-linen transition-colors peer-checked:bg-sage peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-gold" />
        <span className="absolute top-1 left-1 size-4 rounded-full bg-white shadow transition-transform peer-checked:translate-x-5" />
      </span>
      <span>
        <span className="block text-sm font-medium">{label}</span>
        <span className="block text-xs text-charcoal/65">{hint}</span>
      </span>
    </label>
  )
}

function GiftEditor({
  weddingId,
  giftId,
  initial,
  currency,
  onClose,
  onSaved,
}: {
  weddingId: number
  giftId?: number
  initial: GiftInput
  currency: string
  onClose: () => void
  onSaved: (data: { gifts: GiftView[]; reservations: ReservationView[] }) => void
}) {
  const t = useTranslations('Gifts')
  const [gift, setGift] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [fetching, startFetching] = useTransition()
  const [saving, startSaving] = useTransition()
  const ids = useId()
  const dialog = useRef<HTMLDivElement>(null)
  const isFund = gift.kind === 'fund'
  const set = <K extends keyof GiftInput>(key: K, value: GiftInput[K]) => setGift((g) => ({ ...g, [key]: value }))
  const num = (v: string) => (v.trim() === '' ? null : Number(v.replace(',', '.')))

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    dialog.current?.querySelector<HTMLElement>('input,select,textarea')?.focus()
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  const fetchDetails = () =>
    startFetching(async () => {
      setError(null)
      const res = await previewLinkAction({ weddingId, url: gift.url ?? '' })
      if (!res.ok) return setError(res.error)
      const p = res.preview
      if (!p.title && !p.image && p.price === undefined) return setError(t('errors.nothingFound'))
      setGift((g) => ({
        ...g,
        title: g.title || p.title || '',
        imageUrl: g.imageUrl || p.image || '',
        description: g.description || p.description || '',
        price: g.price ?? p.price ?? null,
      }))
    })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    startSaving(async () => {
      const res = await saveGiftAction({ weddingId, giftId, gift })
      if (!res.ok) return setError(res.error)
      onSaved(res)
    })
  }

  return (
    <motion.div className="fixed inset-0 z-50 flex items-end justify-center bg-charcoal/40 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <motion.div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${ids}-title`}
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ type: 'spring', damping: 28, stiffness: 320 }}
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto bg-paper p-6 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id={`${ids}-title`} className="font-serif text-3xl">
            {giftId ? t('editTitle') : isFund ? t('newFund') : t('newGift')}
          </h2>
          <button type="button" onClick={onClose} aria-label={t('close')} className="inline-flex size-10 items-center justify-center hover:bg-linen/60">
            <Icon name="x" />
          </button>
        </div>

        <form onSubmit={submit} className="mt-5 space-y-4">
          <div role="radiogroup" aria-label={t('kind')} className="grid grid-cols-2 gap-2">
            {(['item', 'fund'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                role="radio"
                aria-checked={gift.kind === kind}
                onClick={() => setGift((g) => ({ ...g, kind, goal: kind === 'fund' ? (g.goal ?? 0) : g.goal }))}
                className={`flex items-start gap-3 border p-3 text-left transition-colors ${gift.kind === kind ? 'border-charcoal bg-charcoal text-ivory' : 'border-linen bg-white hover:border-gold/60'}`}
              >
                <Icon name={kind === 'fund' ? 'piggyBank' : 'heart'} className="mt-0.5 shrink-0" />
                <span>
                  <span className="block text-sm font-medium">{kind === 'fund' ? t('kindFund') : t('kindItem')}</span>
                  <span className={`block text-xs ${gift.kind === kind ? 'text-ivory/70' : 'text-charcoal/60'}`}>{kind === 'fund' ? t('kindFundHint') : t('kindItemHint')}</span>
                </span>
              </button>
            ))}
          </div>

          {!isFund && (
            <div>
              <label htmlFor={`${ids}-url`} className={labelCls}>
                {t('shopLink')}
              </label>
              <div className="mt-1.5 flex">
                <input id={`${ids}-url`} type="url" inputMode="url" value={gift.url ?? ''} onChange={(e) => set('url', e.target.value)} placeholder="https://" className={`${inputCls} min-w-0 flex-1`} />
                <button type="button" onClick={fetchDetails} disabled={!/^https?:\/\/\S+\.\S+/.test(gift.url ?? '') || fetching} className="inline-flex shrink-0 items-center gap-1.5 border border-l-0 border-linen bg-white px-3 text-[11px] tracking-[0.12em] uppercase hover:text-sage disabled:opacity-50">
                  <Icon name={fetching ? 'retry' : 'magicWand'} className={fetching ? 'animate-spin' : ''} />
                  {fetching ? t('fetching') : t('fetch')}
                </button>
              </div>
              <p className="mt-1 text-xs text-charcoal/60">{t('shopLinkHint')}</p>
            </div>
          )}

          <div>
            <label htmlFor={`${ids}-title-input`} className={labelCls}>
              {t('title')}
            </label>
            <input id={`${ids}-title-input`} required maxLength={140} value={gift.title} onChange={(e) => set('title', e.target.value)} placeholder={isFund ? t('fundPlaceholder') : t('titlePlaceholder')} className={`${inputCls} mt-1.5`} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            {isFund ? (
              <div className="col-span-2 sm:col-span-1">
                <label htmlFor={`${ids}-goal`} className={labelCls}>
                  {t('goal')} ({currency})
                </label>
                <input id={`${ids}-goal`} type="number" inputMode="decimal" min={0} step="any" value={gift.goal ?? ''} onChange={(e) => set('goal', num(e.target.value))} className={`${inputCls} mt-1.5`} />
                <p className="mt-1 text-xs text-charcoal/60">{t('goalHint')}</p>
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor={`${ids}-price`} className={labelCls}>
                    {t('price')} ({currency})
                  </label>
                  <input id={`${ids}-price`} type="number" inputMode="decimal" min={0} step="any" value={gift.price ?? ''} onChange={(e) => set('price', num(e.target.value))} className={`${inputCls} mt-1.5`} />
                </div>
                <div>
                  <label htmlFor={`${ids}-qty`} className={labelCls}>
                    {t('quantity')}
                  </label>
                  <input id={`${ids}-qty`} type="number" inputMode="numeric" min={1} max={MAX_GIFT_QUANTITY} required value={gift.quantity ?? 1} onChange={(e) => set('quantity', Math.max(1, Math.min(MAX_GIFT_QUANTITY, Math.floor(Number(e.target.value) || 1))))} className={`${inputCls} mt-1.5`} />
                </div>
              </>
            )}
            <div className={isFund ? 'col-span-2 sm:col-span-1' : 'col-span-2'}>
              <span className={labelCls}>{t('priority')}</span>
              <div className="mt-1.5 flex gap-2">
                {(['mustHave', 'niceToHave'] as const).map((p) => (
                  <button key={p} type="button" aria-pressed={gift.priority === p} onClick={() => set('priority', p)} className={`min-h-11 flex-1 border px-2 text-xs transition-colors ${gift.priority === p ? 'border-charcoal bg-charcoal text-ivory' : 'border-linen bg-white hover:border-gold/60'}`}>
                    {p === 'mustHave' ? t('mostWanted') : t('niceToHave')}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label htmlFor={`${ids}-desc`} className={labelCls}>
              {t('description')}
            </label>
            <textarea id={`${ids}-desc`} rows={3} maxLength={600} value={gift.description ?? ''} onChange={(e) => set('description', e.target.value)} placeholder={isFund ? t('fundDescPlaceholder') : t('descPlaceholder')} className={`${inputCls} mt-1.5 resize-y`} />
          </div>

          <div className="flex items-start gap-3">
            <div className="size-16 shrink-0 overflow-hidden bg-linen/60">
              {gift.imageUrl && /^https?:\/\//.test(gift.imageUrl) ? (
                // eslint-disable-next-line @next/next/no-img-element -- external shop images
                <img src={gift.imageUrl} alt="" referrerPolicy="no-referrer" className="size-full object-cover" />
              ) : (
                <span className="flex size-full items-center justify-center text-xl text-gold/60">
                  <Icon name={isFund ? 'piggyBank' : 'heart'} />
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <label htmlFor={`${ids}-img`} className={labelCls}>
                {t('imageLink')}
              </label>
              <input id={`${ids}-img`} type="url" inputMode="url" value={gift.imageUrl ?? ''} onChange={(e) => set('imageUrl', e.target.value)} placeholder="https://" className={`${inputCls} mt-1.5`} />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={gift.hidden ?? false} onChange={(e) => set('hidden', e.target.checked)} className="accent-charcoal" />
            {t('hideFromGuests')}
          </label>

          {error && (
            <p role="alert" className="flex items-start gap-1.5 text-sm text-red-800">
              <Icon name="warning" className="mt-0.5 shrink-0" />
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-linen pt-4">
            <button type="button" onClick={onClose} className="min-h-11 px-4 text-xs tracking-[0.12em] uppercase hover:text-sage">
              {t('cancel')}
            </button>
            <button type="submit" disabled={saving} className={`${btnPrimary} disabled:opacity-60`}>
              {saving ? t('saving') : giftId ? t('save') : t('add')}
            </button>
          </div>
        </form>
      </motion.div>
    </motion.div>
  )
}
