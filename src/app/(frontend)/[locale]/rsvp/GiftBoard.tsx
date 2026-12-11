'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState, useSyncExternalStore } from 'react'

import { Icon } from '@/components/ui/Icon'
import { btnPrimary, inputCls, labelCls } from '@/components/ui/styles'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import type { GiftView } from '@/lib/gifts/service'

import {
  cancelReservationAction,
  markPurchasedAction,
  reserveGiftAction,
  type GiftErrorKey,
} from './giftActions'

/** A reservation this device made: the token lets the guest change it later. */
type Mine = {
  id: number
  token: string
  giftId: number
  quantity: number
  amount: number | null
  purchased: boolean
  paymentDetails?: string | null
}

const storeKey = (slug: string) => `gift-reservations:${slug}`

// Tiny localStorage-backed store so every card sees the same "my reservations"
const listeners = new Set<() => void>()
const cache = new Map<string, Mine[]>()
function readMine(slug: string): Mine[] {
  if (!cache.has(slug)) {
    try {
      const raw = JSON.parse(localStorage.getItem(storeKey(slug)) ?? '[]')
      cache.set(slug, Array.isArray(raw) ? raw : [])
    } catch {
      cache.set(slug, [])
    }
  }
  return cache.get(slug)!
}
function writeMine(slug: string, next: Mine[]) {
  cache.set(slug, next)
  try {
    localStorage.setItem(storeKey(slug), JSON.stringify(next))
  } catch {
    /* private mode: keep in memory */
  }
  listeners.forEach((l) => l())
}
const EMPTY: Mine[] = []
function useMine(slug: string) {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => readMine(slug),
    () => EMPTY,
  )
}

export function GiftBoard({
  slug,
  gifts,
  currency,
  guestName,
  guestSlug,
}: {
  slug: string
  gifts: GiftView[]
  currency: string
  guestName?: string
  guestSlug?: string
}) {
  const t = useTranslations('GiftList')
  const locale = useLocale() as Locale
  const mine = useMine(slug)
  const [filter, setFilter] = useState<'all' | 'available'>('all')
  const money = (n: number) =>
    new Intl.NumberFormat(INTL_LOCALE[locale], {
      style: 'currency',
      currency,
      maximumFractionDigits: n % 1 ? 2 : 0,
    }).format(n)

  // Forget reservations that no longer exist (cancelled by the couple, gift deleted)
  const giftIds = new Set(gifts.map((g) => g.id))
  useEffect(() => {
    const stale = mine.filter((m) => !giftIds.has(m.giftId))
    if (stale.length)
      writeMine(
        slug,
        mine.filter((m) => giftIds.has(m.giftId)),
      )
  })

  const ordered = [...gifts].sort(
    (a, b) => Number(a.progress.complete) - Number(b.progress.complete),
  )
  const shown =
    filter === 'available'
      ? ordered.filter((g) => !g.progress.complete || mine.some((m) => m.giftId === g.id))
      : ordered
  const myGifts = mine
    .map((m) => ({ m, gift: gifts.find((g) => g.id === m.giftId) }))
    .filter((x): x is { m: Mine; gift: GiftView } => Boolean(x.gift))

  return (
    <div>
      {/* This device's reservations */}
      <AnimatePresence initial={false}>
        {myGifts.length > 0 && (
          <motion.section
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            aria-labelledby="mine-heading"
            className="mb-10 overflow-hidden border border-gold/40 bg-gold/5 p-5"
          >
            <h2 id="mine-heading" className="flex items-center gap-2 font-serif text-xl">
              <Icon name="heart" className="text-gold" />
              {t('mine')}
            </h2>
            <ul className="mt-3 divide-y divide-gold/20">
              {myGifts.map(({ m, gift }) => (
                <li
                  key={m.id}
                  className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm"
                >
                  <span className="min-w-0 flex-1 font-medium">
                    {gift.title}
                    {gift.kind === 'fund' && m.amount
                      ? ` · ${money(m.amount)}`
                      : m.quantity > 1
                        ? ` × ${m.quantity}`
                        : ''}
                  </span>
                  <span
                    className={`text-xs ${m.purchased ? 'text-sage-dark' : 'text-charcoal/60'}`}
                  >
                    {gift.kind === 'fund'
                      ? t('pledged')
                      : m.purchased
                        ? t('bought')
                        : t('reservedByYou')}
                  </span>
                </li>
              ))}
            </ul>
          </motion.section>
        )}
      </AnimatePresence>

      {gifts.length === 0 ? (
        <p className="py-16 text-center font-serif text-xl text-charcoal/65 italic">{t('empty')}</p>
      ) : (
        <>
          <div className="mb-6 flex justify-center gap-2" role="group" aria-label={t('filter')}>
            {(['all', 'available'] as const).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={filter === f}
                onClick={() => setFilter(f)}
                className={`min-h-9 border px-4 text-xs tracking-[0.12em] uppercase transition-colors ${filter === f ? 'border-charcoal bg-charcoal text-ivory' : 'border-linen bg-white hover:border-gold/60'}`}
              >
                {t(f === 'all' ? 'filterAll' : 'filterAvailable')}
              </button>
            ))}
          </div>
          <motion.ul layout className="grid gap-6 sm:grid-cols-2">
            <AnimatePresence initial={false}>
              {shown.map((gift, i) => (
                <motion.li
                  key={gift.id}
                  layout
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 8) * 0.04 } }}
                  exit={{ opacity: 0, scale: 0.96 }}
                >
                  <GiftCard
                    slug={slug}
                    gift={gift}
                    mine={mine.filter((m) => m.giftId === gift.id)}
                    money={money}
                    guestName={guestName}
                    guestSlug={guestSlug}
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ul>
        </>
      )}
    </div>
  )
}

function GiftCard({
  slug,
  gift,
  mine,
  money,
  guestName,
  guestSlug,
}: {
  slug: string
  gift: GiftView
  mine: Mine[]
  money: (n: number) => string
  guestName?: string
  guestSlug?: string
}) {
  const t = useTranslations('GiftList')
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<GiftErrorKey | null>(null)
  const [justPledged, setJustPledged] = useState<{ amount: number; details: string | null } | null>(
    null,
  )
  const [copied, setCopied] = useState(false)
  const isFund = gift.kind === 'fund'
  const { progress } = gift
  const mineHere = mine[0]
  const fullyTaken = !isFund && progress.complete

  const submit = async (form: FormData) => {
    setBusy(true)
    setError(null)
    const amount = Number(String(form.get('amount') ?? '').replace(',', '.'))
    const res = await reserveGiftAction({
      slug,
      giftId: gift.id,
      guestSlug,
      name: String(form.get('name') ?? ''),
      email: String(form.get('email') ?? ''),
      message: String(form.get('message') ?? '') || undefined,
      quantity: isFund ? undefined : Number(form.get('quantity') ?? 1),
      amount: isFund ? amount : undefined,
      website: String(form.get('website') ?? '') || undefined,
    })
    setBusy(false)
    if (!res.ok) return setError(res.error)
    writeMine(slug, [
      ...readMine(slug),
      { ...res.reservation, purchased: false, paymentDetails: res.paymentDetails },
    ])
    setOpen(false)
    if (isFund)
      setJustPledged({ amount: res.reservation.amount ?? amount, details: res.paymentDetails })
  }

  const cancel = async (m: Mine) => {
    setBusy(true)
    const res = await cancelReservationAction({ slug, id: m.id, token: m.token })
    setBusy(false)
    if (!res.ok && res.error !== 'notYours') return setError(res.error)
    writeMine(
      slug,
      readMine(slug).filter((x) => x.id !== m.id),
    )
    setJustPledged(null)
  }

  const togglePurchased = async (m: Mine) => {
    setBusy(true)
    const res = await markPurchasedAction({
      slug,
      id: m.id,
      token: m.token,
      purchased: !m.purchased,
    })
    setBusy(false)
    if (!res.ok) return setError(res.error)
    writeMine(
      slug,
      readMine(slug).map((x) => (x.id === m.id ? { ...x, purchased: !m.purchased } : x)),
    )
  }

  const details = justPledged?.details ?? mineHere?.paymentDetails ?? null

  return (
    <article
      className={`flex h-full flex-col border bg-white transition-shadow hover:shadow-[0_14px_40px_-24px_rgba(44,42,41,0.45)] ${mineHere ? 'border-gold/60' : 'border-linen'}`}
    >
      <div className="relative aspect-[3/2] overflow-hidden bg-linen/60">
        {gift.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element -- external shop images
          <img
            src={gift.imageUrl}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className={`size-full object-cover ${fullyTaken && !mineHere ? 'opacity-50 grayscale' : ''}`}
          />
        ) : (
          <div className="flex size-full items-center justify-center text-5xl text-gold/50">
            <Icon name={isFund ? 'piggyBank' : 'heart'} />
          </div>
        )}
        {gift.priority === 'mustHave' && !fullyTaken && (
          <span className="absolute top-3 left-3 bg-gold px-2.5 py-1 text-[10px] tracking-[0.15em] text-white uppercase">
            {t('mostWanted')}
          </span>
        )}
        {fullyTaken && (
          <span className="absolute inset-x-0 bottom-0 bg-charcoal/80 py-2 text-center text-xs tracking-[0.2em] text-ivory uppercase">
            {mineHere ? t('reservedByYou') : t('reserved')}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-5">
        <h3 className="font-serif text-2xl leading-snug">{gift.title}</h3>
        {gift.description && (
          <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-charcoal/75">
            {gift.description}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {!isFund && gift.price != null && (
            <span className="font-medium tabular-nums">{money(gift.price)}</span>
          )}
          {gift.url && (
            <a
              href={gift.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="inline-flex items-center gap-1 text-sage underline decoration-gold/40 underline-offset-4 hover:text-gold"
            >
              {t('viewInShop')}
              <Icon name="arrowRight" className="-rotate-45" />
            </a>
          )}
        </div>

        {/* Availability */}
        <div className="mt-4">
          {!(isFund && !gift.goal) && (
            <div className="h-1.5 overflow-hidden bg-linen">
              <motion.div
                className={`h-full ${progress.complete ? 'bg-sage' : 'bg-gold'}`}
                initial={{ width: 0 }}
                whileInView={{ width: `${progress.percent}%` }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>
          )}
          <p className="mt-1.5 text-xs text-charcoal/65 tabular-nums">
            {isFund
              ? gift.goal
                ? t('fundProgress', { raised: money(progress.taken), goal: money(gift.goal) })
                : t('fundOpen', { raised: money(progress.taken) })
              : progress.complete
                ? t('allReserved')
                : gift.quantity > 1
                  ? t('stillNeeded', { left: progress.remaining, total: gift.quantity })
                  : t('available')}
          </p>
        </div>

        {/* Pledge thank-you + payment details */}
        <AnimatePresence>
          {isFund && details && mineHere && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="mt-4 overflow-hidden border-l-2 border-sage bg-sage-soft/60 p-3 text-sm"
            >
              <p className="font-medium text-sage-dark">{t('howToSend')}</p>
              <p className="mt-1 font-mono text-[13px] whitespace-pre-line">{details}</p>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(details)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 2000)
                }}
                className="mt-2 inline-flex items-center gap-1 text-xs text-sage underline hover:text-gold"
              >
                <Icon name={copied ? 'check' : 'clipboard'} />
                {copied ? t('copied') : t('copy')}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {error && (
          <p role="alert" className="mt-3 flex items-start gap-1.5 text-sm text-red-800">
            <Icon name="warning" className="mt-0.5 shrink-0" />
            {t(`errors.${error}`)}
          </p>
        )}

        <div className="mt-auto pt-5">
          {mine.length > 0 ? (
            <div className="space-y-2">
              {mine.map((m) => (
                <div key={m.id} className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="inline-flex items-center gap-1.5 text-sage-dark">
                    <Icon name="checkCircle" />
                    {isFund
                      ? t('youPledged', { amount: money(m.amount ?? 0) })
                      : m.purchased
                        ? t('bought')
                        : t('reservedByYou')}
                    {!isFund && m.quantity > 1 && ` × ${m.quantity}`}
                  </span>
                  <span className="ml-auto flex gap-3">
                    {!isFund && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => togglePurchased(m)}
                        className="text-xs text-sage underline hover:text-gold"
                      >
                        {m.purchased ? t('notBoughtYet') : t('markBought')}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => cancel(m)}
                      className="text-xs text-charcoal/60 underline hover:text-red-800"
                    >
                      {t('cancel')}
                    </button>
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {!fullyTaken && (
            <AnimatePresence mode="wait" initial={false}>
              {open ? (
                <motion.form
                  key="form"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  action={submit}
                  className={`space-y-3 overflow-hidden ${mine.length ? 'mt-4 border-t border-linen pt-4' : ''}`}
                >
                  {isFund ? (
                    <div>
                      <label htmlFor={`amount-${gift.id}`} className={labelCls}>
                        {t('amount')}
                      </label>
                      <input
                        id={`amount-${gift.id}`}
                        name="amount"
                        type="number"
                        inputMode="decimal"
                        min={1}
                        step="any"
                        required
                        className={`${inputCls} mt-1.5`}
                      />
                    </div>
                  ) : (
                    progress.remaining > 1 && (
                      <div>
                        <label htmlFor={`qty-${gift.id}`} className={labelCls}>
                          {t('quantity')}
                        </label>
                        <select
                          id={`qty-${gift.id}`}
                          name="quantity"
                          defaultValue="1"
                          className={`${inputCls} mt-1.5`}
                        >
                          {Array.from({ length: Math.min(progress.remaining, 20) }, (_, i) => (
                            <option key={i + 1} value={i + 1}>
                              {i + 1}
                            </option>
                          ))}
                        </select>
                      </div>
                    )
                  )}
                  <div>
                    <label htmlFor={`name-${gift.id}`} className={labelCls}>
                      {t('yourName')}
                    </label>
                    <input
                      id={`name-${gift.id}`}
                      name="name"
                      required
                      maxLength={120}
                      defaultValue={guestName}
                      autoComplete="name"
                      className={`${inputCls} mt-1.5`}
                    />
                  </div>
                  <div>
                    <label htmlFor={`email-${gift.id}`} className={labelCls}>
                      {t('email')}{' '}
                      <span className="tracking-normal text-charcoal/50 normal-case">
                        ({t('optional')})
                      </span>
                    </label>
                    <input
                      id={`email-${gift.id}`}
                      name="email"
                      type="email"
                      maxLength={254}
                      autoComplete="email"
                      className={`${inputCls} mt-1.5`}
                    />
                  </div>
                  <div>
                    <label htmlFor={`msg-${gift.id}`} className={labelCls}>
                      {t('message')}{' '}
                      <span className="tracking-normal text-charcoal/50 normal-case">
                        ({t('optional')})
                      </span>
                    </label>
                    <textarea
                      id={`msg-${gift.id}`}
                      name="message"
                      rows={2}
                      maxLength={500}
                      className={`${inputCls} mt-1.5 resize-y`}
                    />
                  </div>
                  <div
                    aria-hidden="true"
                    className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
                  >
                    <input name="website" tabIndex={-1} autoComplete="off" />
                  </div>
                  <p className="text-xs text-charcoal/60">
                    {isFund ? t('pledgeNote') : t('reserveNote')}
                  </p>
                  <div className="flex items-center gap-3">
                    <button
                      type="submit"
                      disabled={busy}
                      className={`${btnPrimary} inline-flex items-center gap-2 disabled:opacity-60`}
                    >
                      <Icon name={isFund ? 'piggyBank' : 'heart'} />
                      {busy ? t('saving') : isFund ? t('confirmPledge') : t('confirmReserve')}
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      className="text-xs tracking-[0.12em] uppercase hover:text-sage"
                    >
                      {t('cancel')}
                    </button>
                  </div>
                </motion.form>
              ) : (
                (isFund || mine.length === 0) && (
                  <motion.button
                    key="open"
                    type="button"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => setOpen(true)}
                    className={`${mine.length ? 'mt-3' : ''} inline-flex min-h-11 w-full items-center justify-center gap-2 border border-charcoal px-4 text-[11px] tracking-[0.18em] uppercase transition-colors hover:bg-charcoal hover:text-ivory`}
                  >
                    <Icon name={isFund ? 'piggyBank' : 'heart'} />
                    {isFund ? (mine.length ? t('pledgeAgain') : t('pledge')) : t('reserve')}
                  </motion.button>
                )
              )}
            </AnimatePresence>
          )}
        </div>
      </div>
    </article>
  )
}
