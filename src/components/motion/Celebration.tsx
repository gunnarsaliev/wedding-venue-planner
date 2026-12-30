'use client'

import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { INTL_LOCALE } from '@/i18n/locales'
import { optionLabel } from '@/i18n/options'

import { EASE_OUT } from './index'

export const CELEBRATE_EVENT = 'vv:celebrate'

type MoneyDetail = {
  /** New money recorded */
  amount: number
  /** Who it came from, e.g. "Bride's Parents" */
  source: string
  /** true = money arrived, false = a new pledge */
  received?: boolean
  currency?: string
}

/** A guest said yes: a smaller, shorter burst. */
type GuestDetail = { guest: string }

export type CelebrateDetail = MoneyDetail | GuestDetail

/** Fire the celebration from anywhere in the app. */
export function celebrate(detail: CelebrateDetail) {
  window.dispatchEvent(new CustomEvent<CelebrateDetail>(CELEBRATE_EVENT, { detail }))
}

const COLORS = ['#cdea5a', '#f4e867', '#f2bf6b', '#e2679b', '#d63fae', '#2b0b0d']

type Piece = { id: number; x: number; peak: number; fall: number; rotate: number; size: number; round: boolean; color: string; delay: number; duration: number }
type Burst = { id: number; detail: CelebrateDetail; pieces: Piece[] }

function makePieces(seed: number, small: boolean): Piece[] {
  return Array.from({ length: small ? 24 : 44 }, (_, i) => {
    const angle = (Math.random() - 0.5) * Math.PI * 0.9 // mostly upwards
    const power = (180 + Math.random() * 260) * (small ? 0.6 : 1)
    return {
      id: seed * 100 + i,
      x: Math.sin(angle) * power * 1.4,
      peak: -Math.cos(angle) * power,
      fall: (220 + Math.random() * 260) * (small ? 0.6 : 1),
      rotate: (Math.random() - 0.5) * 900,
      size: 6 + Math.random() * 6,
      round: Math.random() > 0.6,
      color: COLORS[i % COLORS.length],
      delay: Math.random() * 0.12,
      duration: (small ? 1 : 1.5) + Math.random() * (small ? 0.5 : 0.8),
    }
  })
}

const WORDS = ['0', '1', '2', '3'] as const

/** Mounted once in the layout. Shows a short confetti burst and a thank-you card. */
export function Celebration() {
  const t = useTranslations('Celebration')
  const tOpt = useTranslations('Options')
  const locale = useLocale()
  const [burst, setBurst] = useState<Burst | null>(null)
  const reduceMotion = useReducedMotion()

  useEffect(() => {
    const onCelebrate = (e: Event) => {
      const detail = (e as CustomEvent<CelebrateDetail>).detail
      if (!detail || !('guest' in detail || detail.amount > 0)) return
      setBurst((prev) => {
        const id = (prev?.id ?? 0) + 1
        return { id, detail, pieces: makePieces(id, 'guest' in detail) }
      })
    }
    window.addEventListener(CELEBRATE_EVENT, onCelebrate)
    return () => window.removeEventListener(CELEBRATE_EVENT, onCelebrate)
  }, [])

  useEffect(() => {
    if (!burst) return
    const t = setTimeout(() => setBurst((b) => (b?.id === burst.id ? null : b)), 'guest' in burst.detail ? 2200 : 3600)
    return () => clearTimeout(t)
  }, [burst])

  const money = (n: number, currency = 'EUR') =>
    new Intl.NumberFormat(INTL_LOCALE[locale], { style: 'currency', currency, maximumFractionDigits: 0 }).format(n)

  return (
    <div className="pointer-events-none fixed inset-0 z-[80] overflow-hidden" aria-live="polite">
      <AnimatePresence>
        {burst && (
          <motion.div key={burst.id} className="absolute inset-0" exit={{ opacity: 0, transition: { duration: 0.4 } }}>
            {!reduceMotion && (
              <div className="absolute top-[55%] left-1/2">
                {burst.pieces.map((p) => (
                  <motion.span
                    key={p.id}
                    className="absolute block"
                    style={{ width: p.size, height: p.round ? p.size : p.size * 0.45, background: p.color, borderRadius: p.round ? '9999px' : '1px' }}
                    initial={{ x: 0, y: 0, opacity: 1, rotate: 0, scale: 0.6 }}
                    animate={{
                      x: [0, p.x * 0.7, p.x],
                      y: [0, p.peak, p.peak + p.fall],
                      rotate: p.rotate,
                      scale: [0.6, 1, 1],
                      opacity: [1, 1, 0],
                    }}
                    transition={{ duration: p.duration, delay: p.delay, times: [0, 0.35, 1], ease: ['easeOut', 'easeIn'] }}
                  />
                ))}
              </div>
            )}
            <div className="absolute inset-x-0 top-[38%] flex justify-center px-6">
              <motion.div
                role="status"
                className="rounded-3xl border border-linen bg-white/95 px-7 py-5 text-center shadow-[0_24px_60px_-28px_rgb(35_33_32/0.55)] backdrop-blur"
                initial={{ opacity: 0, y: 16, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 380, damping: 24 } }}
                exit={{ opacity: 0, y: -10, transition: { duration: 0.3, ease: EASE_OUT } }}
              >
                {'guest' in burst.detail ? (
                  <p className="text-lg font-semibold">🎉 {t('guestComing', { name: burst.detail.guest })}</p>
                ) : (
                  <>
                    <p className="text-[11px] font-medium tracking-[0.3em] text-sage uppercase">
                      ✦ {t(`words.${WORDS[burst.id % WORDS.length]}`)}
                    </p>
                    <p className="mt-1 font-serif text-3xl font-medium text-gold">{money(burst.detail.amount, burst.detail.currency)}</p>
                    <p className="mt-0.5 text-sm text-charcoal/80">
                      {t(burst.detail.received ? 'receivedFrom' : 'pledgedBy', { source: optionLabel(tOpt, 'fundingSource', burst.detail.source) })}
                    </p>
                  </>
                )}
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
