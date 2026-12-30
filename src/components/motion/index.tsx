'use client'

/**
 * Small, reusable Motion primitives. Everything respects the OS
 * "reduce motion" setting through <MotionProvider> (reducedMotion="user").
 */
import { animate, motion, MotionConfig, stagger, useInView, useMotionValue, useReducedMotion, useTransform, type Variants } from 'motion/react'
import { useLocale } from 'next-intl'
import React, { useEffect, useRef } from 'react'

import { INTL_LOCALE } from '@/i18n/locales'

export const EASE_OUT = [0.22, 1, 0.36, 1] as const

/** Trigger as soon as any part is on screen (tall sections never wait), slightly before it scrolls in. */
const VIEWPORT = { once: true, amount: 'some', margin: '0px 0px -8% 0px' } as const

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.5, ease: EASE_OUT }}>
      {children}
    </MotionConfig>
  )
}

type A11yProps = { id?: string; 'aria-labelledby'?: string; 'aria-label'?: string }

type Tag = 'div' | 'section' | 'article' | 'li' | 'ul' | 'header' | 'p' | 'span'

/** Fades and lifts content in when it scrolls into view (or on mount with `immediate`). */
export function Reveal({
  as = 'div',
  delay = 0,
  y = 16,
  immediate = false,
  className,
  children,
  ...a11y
}: {
  as?: Tag
  delay?: number
  y?: number
  immediate?: boolean
  className?: string
  children: React.ReactNode
} & A11yProps) {
  const Component = motion[as] as typeof motion.div
  const target = { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE_OUT, delay } }
  return (
    <Component
      {...a11y}
      className={className}
      initial={{ opacity: 0, y }}
      {...(immediate ? { animate: target } : { whileInView: target, viewport: VIEWPORT })}
    >
      {children}
    </Component>
  )
}

const containerVariants = (interval: number, startDelay: number): Variants => ({
  hidden: {},
  show: { transition: { delayChildren: stagger(interval, { startDelay }) } },
})

export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 18 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: EASE_OUT } },
}

/** Staggers its <StaggerItem> children in, one after another. */
export function Stagger({
  as = 'div',
  interval = 0.08,
  delay = 0,
  immediate = false,
  className,
  children,
  ...a11y
}: {
  as?: Tag
  interval?: number
  delay?: number
  immediate?: boolean
  className?: string
  children: React.ReactNode
} & A11yProps) {
  const Component = motion[as] as typeof motion.div
  return (
    <Component
      {...a11y}
      className={className}
      variants={containerVariants(interval, delay)}
      initial="hidden"
      {...(immediate ? { animate: 'show' } : { whileInView: 'show', viewport: VIEWPORT })}
    >
      {children}
    </Component>
  )
}

export function StaggerItem({
  as = 'div',
  className,
  hover = false,
  children,
  ...a11y
}: {
  as?: Tag
  className?: string
  /** Gentle lift on hover, for cards */
  hover?: boolean
  children: React.ReactNode
} & A11yProps) {
  const Component = motion[as] as typeof motion.div
  return (
    <Component
      {...a11y}
      className={className}
      variants={itemVariants}
      {...(hover && {
        whileHover: { y: -4, transition: { type: 'spring', stiffness: 400, damping: 28 } },
      })}
    >
      {children}
    </Component>
  )
}

/** Counts up to a number when it comes into view; re-animates smoothly when the value changes. */
export function AnimatedNumber({
  value,
  currency,
  suffix = '',
  className,
}: {
  value: number
  /** ISO currency code to format as money (e.g. "EUR"); omit for a plain number */
  currency?: string
  suffix?: string
  className?: string
}) {
  const locale = useLocale()
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  const reduceMotion = useReducedMotion()
  // Starts at the real value so server HTML, screen readers and no-JS visitors get correct numbers
  const mv = useMotionValue(value)
  const fmt = currency
    ? new Intl.NumberFormat(INTL_LOCALE[locale], { style: 'currency', currency, maximumFractionDigits: 0 })
    : new Intl.NumberFormat(INTL_LOCALE[locale], { maximumFractionDigits: 0 })
  const text = useTransform(mv, (v) => `${fmt.format(Math.round(v))}${suffix}`)

  // Numbers that start off-screen count up from zero when scrolled to;
  // ones already visible stay put (no flash), then animate on later changes.
  useEffect(() => {
    const el = ref.current
    if (!el || reduceMotion) return
    const { top, bottom } = el.getBoundingClientRect()
    if (top > window.innerHeight || bottom < 0) mv.jump(0)
  }, [mv, reduceMotion])

  useEffect(() => {
    if (!inView) return
    if (reduceMotion) {
      mv.jump(value)
      return
    }
    const controls = animate(mv, value, { duration: 1.1, ease: EASE_OUT })
    return () => controls.stop()
  }, [inView, value, mv, reduceMotion])

  return (
    <span ref={ref} className={`tabular-nums ${className ?? ''}`}>
      <motion.span aria-hidden="true">{text}</motion.span>
      <span className="sr-only">{`${fmt.format(value)}${suffix}`}</span>
    </span>
  )
}

/** A progress bar whose fill grows in when visible. `value` is 0–100. */
export function ProgressBar({
  value,
  className = 'h-1.5 bg-linen',
  barClassName = 'bg-brand',
  label,
}: {
  value: number
  className?: string
  barClassName?: string
  label?: string
}) {
  const pct = Math.max(0, Math.min(100, value))
  const ref = useRef<HTMLSpanElement>(null)
  const inView = useInView(ref, { once: true })
  return (
    <span
      ref={ref}
      className={`block overflow-hidden ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(pct)}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
    >
      <motion.span
        className={`block h-full origin-left ${barClassName}`}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: inView ? pct / 100 : 0 }}
        transition={{ duration: 0.9, ease: EASE_OUT }}
      />
    </span>
  )
}

/** Slowly drifting, blurred colour glows for hero backgrounds. */
export function AmbientGlow() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <motion.div
        className="absolute -top-24 -left-24 size-[28rem] rounded-full bg-gold-light/25 blur-3xl"
        animate={{ x: [0, 60, 0], y: [0, 30, 0] }}
        transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute -right-24 bottom-0 size-[30rem] rounded-full bg-sage/15 blur-3xl"
        animate={{ x: [0, -50, 0], y: [0, -40, 0] }}
        transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
      />
    </div>
  )
}

/** Gentle floating motion, e.g. for the rings emblem. */
export function Float({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div
      className={className}
      animate={{ y: [0, -6, 0], rotate: [0, 3, 0] }}
      transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}
    >
      {children}
    </motion.div>
  )
}
