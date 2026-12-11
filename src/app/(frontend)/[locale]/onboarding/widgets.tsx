'use client'

import { AnimatePresence, motion, type Variants } from 'motion/react'
import { useLocale, useTranslations } from 'next-intl'
import { useId, useMemo, useState } from 'react'

import { AnimatedNumber, EASE_OUT } from '@/components/motion'
import { Icon, optionIcon, type IconName } from '@/components/ui/Icon'
import { btnPrimary, btnSecondary, inputCls, labelCls } from '@/components/ui/styles'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import type {
  AskAmountsInput,
  AskChoiceInput,
  AskContactInput,
  AskDateInput,
  AskNumberInput,
  AskOutput,
  AskToolName,
  ConfirmSummaryInput,
} from '@/lib/onboarding/chatTools'

type Answer = (output: AskOutput) => void

const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.08 } },
}
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.35, ease: EASE_OUT } },
}

/** Card that springs in under Eve's message. */
function Card({ children, question, icon }: { children: React.ReactNode; question: string; icon: IconName }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { type: 'spring', stiffness: 260, damping: 26 } }}
      exit={{ opacity: 0, y: -6, scale: 0.98, transition: { duration: 0.2 } }}
      className="max-w-xl border border-linen bg-paper p-4 shadow-[0_10px_30px_-18px_rgba(44,42,41,0.35)] sm:p-5"
    >
      <div className="mb-3 flex items-start gap-3">
        <motion.span
          initial={{ scale: 0.4, rotate: -25, opacity: 0 }}
          animate={{ scale: 1, rotate: 0, opacity: 1, transition: { type: 'spring', stiffness: 380, damping: 18, delay: 0.05 } }}
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-sage-soft text-sage-dark"
        >
          <Icon name={icon} className="text-lg" />
        </motion.span>
        <p className="pt-1 font-serif text-lg leading-snug">{question}</p>
      </div>
      {children}
    </motion.div>
  )
}

function Check({ on }: { on: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
      <motion.path d="M3 8.5l3.2 3L13 4.5" initial={false} animate={{ pathLength: on ? 1 : 0, opacity: on ? 1 : 0 }} transition={{ duration: 0.25, ease: EASE_OUT }} />
    </svg>
  )
}

/** Appears with a little lift when the answer is ready to send. */
function Footer({ children }: { children: React.ReactNode }) {
  return <motion.div layout className="mt-4 flex flex-wrap items-center justify-between gap-3">{children}</motion.div>
}

/** "Continue" label with an arrow that nudges forward on hover. */
function ContinueLabel() {
  const t = useTranslations('OnboardingWidgets')
  return (
    <span className="group inline-flex items-center gap-2">
      {t('continue')}
      <Icon name="arrowRight" className="transition-transform duration-200 group-hover:translate-x-1" />
    </span>
  )
}

function SkipButton({ onAnswer }: { onAnswer: Answer }) {
  const t = useTranslations('OnboardingWidgets')
  return (
    <button type="button" onClick={() => onAnswer({ display: t('skipped'), skipped: true })} className="inline-flex min-h-10 items-center gap-1.5 px-2 text-sm text-charcoal/70 underline-offset-4 hover:text-charcoal hover:underline">
      <Icon name="skip" />
      {t('skip')}
    </button>
  )
}

/* ------------------------------------------------------------------ */

function ChoiceWidget({ input, onAnswer }: { input: AskChoiceInput; onAnswer: Answer }) {
  const t = useTranslations('OnboardingWidgets')
  const groupId = useId()
  const [selected, setSelected] = useState<string[]>([])
  const labelOf = (v: string) => input.options.find((o) => o.value === v)?.label ?? v

  const toggle = (value: string) => {
    if (!input.multiple) {
      setSelected([value])
      // Let the highlight glide over before the card collapses
      setTimeout(() => onAnswer({ display: labelOf(value), selected: [value] }), 260)
      return
    }
    setSelected((s) => (s.includes(value) ? s.filter((v) => v !== value) : [...s, value]))
  }

  return (
    <Card question={input.question} icon={input.multiple ? 'listChecks' : 'heart'}>
      <motion.ul variants={listVariants} initial="hidden" animate="show" className="flex flex-wrap gap-2" role={input.multiple ? 'group' : 'radiogroup'}>
        {input.options.map((o) => {
          const on = selected.includes(o.value)
          const icon = optionIcon(o.value)
          return (
            <motion.li key={o.value} variants={itemVariants}>
              <motion.button
                type="button"
                role={input.multiple ? 'checkbox' : 'radio'}
                aria-checked={on}
                onClick={() => toggle(o.value)}
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.95 }}
                className={`relative flex min-h-11 items-center gap-2 overflow-hidden border px-3.5 py-2 text-left text-sm transition-colors ${on ? 'border-sage text-ivory' : 'border-linen bg-white hover:border-gold/60'}`}
              >
                {on && (
                  <motion.span
                    layoutId={input.multiple ? undefined : `choice-${groupId}`}
                    initial={input.multiple ? { scale: 0.6, opacity: 0 } : false}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 bg-sage"
                  />
                )}
                {input.multiple && (
                  <span className={`relative flex size-[18px] shrink-0 items-center justify-center border ${on ? 'border-ivory/70' : 'border-charcoal/30'}`}>
                    <Check on={on} />
                  </span>
                )}
                {icon && (
                  <motion.span
                    className={`relative flex ${on ? 'text-ivory' : 'text-sage'}`}
                    animate={on ? { scale: [1, 1.35, 1], rotate: [0, -10, 0] } : { scale: 1, rotate: 0 }}
                    transition={{ duration: 0.4, ease: EASE_OUT }}
                  >
                    <Icon name={icon} className="text-lg" />
                  </motion.span>
                )}
                <span className="relative">
                  <span className="block leading-tight">{o.label}</span>
                  {o.hint && <span className={`block text-xs ${on ? 'text-ivory/80' : 'text-charcoal/60'}`}>{o.hint}</span>}
                </span>
              </motion.button>
            </motion.li>
          )
        })}
      </motion.ul>

      {(input.multiple || input.allowSkip) && (
        <Footer>
          {input.multiple ? (
            <motion.span key={selected.length} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="text-xs tracking-wide text-charcoal/70">
              {t('selected', { count: selected.length })}
            </motion.span>
          ) : (
            <span />
          )}
          <span className="flex items-center gap-2">
            {input.allowSkip && <SkipButton onAnswer={onAnswer} />}
            <AnimatePresence>
              {input.multiple && selected.length > 0 && (
                <motion.button
                  type="button"
                  initial={{ opacity: 0, scale: 0.9, x: 8 }}
                  animate={{ opacity: 1, scale: 1, x: 0 }}
                  exit={{ opacity: 0, scale: 0.9, x: 8 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => onAnswer({ display: selected.map(labelOf).join(', '), selected })}
                  className={btnPrimary}
                >
                  <ContinueLabel />
                </motion.button>
              )}
            </AnimatePresence>
          </span>
        </Footer>
      )}
    </Card>
  )
}

/* ------------------------------------------------------------------ */

function DateWidget({ input, onAnswer }: { input: AskDateInput; onAnswer: Answer }) {
  const t = useTranslations('OnboardingWidgets')
  const locale = useLocale() as Locale
  const [date, setDate] = useState('')
  const today = new Date().toISOString().slice(0, 10)
  const pretty = date ? new Date(`${date}T12:00:00`).toLocaleDateString(INTL_LOCALE[locale], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : ''

  return (
    <Card question={input.question} icon="calendarHeart">
      <label className={labelCls} htmlFor="ob-date">
        {t('dateLabel')}
      </label>
      <input id="ob-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} className={`${inputCls} text-base`} />
      <AnimatePresence initial={false}>
        {pretty && (
          <motion.p key={pretty} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-2 overflow-hidden font-serif text-xl text-sage">
            {pretty}
          </motion.p>
        )}
      </AnimatePresence>
      <Footer>
        {input.allowUndecided ? (
          <button type="button" onClick={() => onAnswer({ display: t('notDecided'), date: null })} className={`${btnSecondary} inline-flex items-center gap-2`}>
            <Icon name="calendarX" />
            {t('notDecided')}
          </button>
        ) : (
          <span />
        )}
        <motion.button type="button" disabled={!date} whileTap={{ scale: 0.96 }} onClick={() => onAnswer({ display: pretty, date })} className={btnPrimary}>
          <ContinueLabel />
        </motion.button>
      </Footer>
    </Card>
  )
}

/* ------------------------------------------------------------------ */

function NumberWidget({ input, onAnswer }: { input: AskNumberInput; onAnswer: Answer }) {
  const t = useTranslations('OnboardingWidgets')
  const groupId = useId()
  const clamp = (n: number) => Math.min(input.max, Math.max(input.min, n))
  const [value, setValue] = useState(clamp(input.suggested))
  const presets = input.presets.filter((p) => p >= input.min && p <= input.max)

  return (
    <Card question={input.question} icon="usersThree">
      <div className="flex items-center justify-center gap-5">
        <motion.button type="button" aria-label={t('decrease')} whileTap={{ scale: 0.85 }} onClick={() => setValue((v) => clamp(v - input.step))} className="flex size-12 items-center justify-center border border-linen bg-white text-2xl hover:border-gold/60">
          <Icon name="minus" />
        </motion.button>
        <p className="min-w-28 text-center" aria-live="polite">
          <AnimatedNumber value={value} className="block font-serif text-5xl font-medium text-charcoal" />
          <span className="text-xs tracking-[0.15em] text-charcoal/70 uppercase">{input.unit}</span>
        </p>
        <motion.button type="button" aria-label={t('increase')} whileTap={{ scale: 0.85 }} onClick={() => setValue((v) => clamp(v + input.step))} className="flex size-12 items-center justify-center border border-linen bg-white text-2xl hover:border-gold/60">
          <Icon name="plus" />
        </motion.button>
      </div>
      <input
        type="range"
        min={input.min}
        max={input.max}
        step={input.step}
        value={value}
        onChange={(e) => setValue(Number(e.target.value))}
        aria-label={input.unit}
        className="mt-4 w-full accent-sage"
      />
      {presets.length > 0 && (
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {presets.map((p) => (
            <button key={p} type="button" onClick={() => setValue(p)} className="relative min-h-9 px-3 text-sm">
              {value === p && <motion.span layoutId={`preset-${groupId}`} transition={{ type: 'spring', stiffness: 420, damping: 32 }} className="absolute inset-0 border border-gold bg-gold/10" />}
              <span className="relative">{p}</span>
            </button>
          ))}
        </div>
      )}
      <Footer>
        <span />
        <motion.button type="button" whileTap={{ scale: 0.96 }} onClick={() => onAnswer({ display: `${value} ${input.unit}`, value })} className={btnPrimary}>
          <ContinueLabel />
        </motion.button>
      </Footer>
    </Card>
  )
}

/* ------------------------------------------------------------------ */

function AmountsWidget({ input, onAnswer }: { input: AskAmountsInput; onAnswer: Answer }) {
  const t = useTranslations('OnboardingWidgets')
  const locale = useLocale() as Locale
  const [raw, setRaw] = useState<Record<string, string>>({})
  const amounts = useMemo(() => {
    const out: Record<string, number> = {}
    for (const f of input.fields) {
      const n = Number((raw[f.key] ?? '').replace(/[,\s]/g, ''))
      if (Number.isFinite(n) && n > 0) out[f.key] = n
    }
    return out
  }, [raw, input.fields])
  const total = Object.values(amounts).reduce((a, b) => a + b, 0)
  const money = (n: number) => new Intl.NumberFormat(INTL_LOCALE[locale], { style: 'currency', currency: input.currency, maximumFractionDigits: 0 }).format(n)

  return (
    <Card question={input.question} icon="coins">
      <motion.ul variants={listVariants} initial="hidden" animate="show" className="space-y-2">
        {input.fields.map((f) => (
          <motion.li key={f.key} variants={itemVariants} className="grid grid-cols-[1fr_9rem] items-center gap-3">
            <label htmlFor={`ob-amt-${f.key}`} className="flex items-center gap-2 text-sm">
              <Icon name={optionIcon(f.key) ?? 'handHeart'} className={`text-base transition-colors ${amounts[f.key] ? 'text-gold' : 'text-sage'}`} />
              {f.label}
            </label>
            <input
              id={`ob-amt-${f.key}`}
              inputMode="decimal"
              placeholder="0"
              value={raw[f.key] ?? ''}
              onChange={(e) => setRaw((r) => ({ ...r, [f.key]: e.target.value }))}
              className={`${inputCls} mt-0 text-right tabular-nums`}
            />
          </motion.li>
        ))}
      </motion.ul>
      <div className="mt-4 flex items-baseline justify-between border-t border-linen pt-3">
        <span className="text-xs tracking-[0.15em] text-charcoal/70 uppercase">{t('total')}</span>
        <AnimatedNumber value={total} currency={input.currency} className="font-serif text-2xl font-medium text-sage" />
      </div>
      <Footer>
        {input.allowSkip ? <SkipButton onAnswer={onAnswer} /> : <span />}
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          disabled={total === 0}
          onClick={() =>
            onAnswer({
              display: input.fields.filter((f) => amounts[f.key]).map((f) => `${f.label}: ${money(amounts[f.key])}`).join(' · '),
              amounts,
            })
          }
          className={btnPrimary}
        >
          <ContinueLabel />
        </motion.button>
      </Footer>
    </Card>
  )
}

/* ------------------------------------------------------------------ */

function ContactWidget({ input, onAnswer }: { input: AskContactInput; onAnswer: Answer }) {
  const t = useTranslations('OnboardingWidgets')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [touched, setTouched] = useState(false)
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())

  return (
    <Card question={input.question} icon="userPlus">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="ob-name" className={`${labelCls} flex items-center gap-1.5`}>
            <Icon name="user" />
            {t('nameLabel')}
          </label>
          <input id="ob-name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className={inputCls} />
        </div>
        <div>
          <label htmlFor="ob-email" className={`${labelCls} flex items-center gap-1.5`}>
            <Icon name="envelope" />
            {t('emailLabel')}
          </label>
          <input
            id="ob-email"
            type="email"
            inputMode="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouched(true)}
            aria-invalid={touched && email !== '' && !valid ? true : undefined}
            className={inputCls}
          />
          <AnimatePresence>
            {touched && email !== '' && !valid && (
              <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="mt-1 overflow-hidden text-xs text-red-800">
                {t('emailInvalid')}
              </motion.p>
            )}
          </AnimatePresence>
        </div>
      </div>
      <Footer>
        {input.allowSkip ? <SkipButton onAnswer={onAnswer} /> : <span />}
        <motion.button
          type="button"
          whileTap={{ scale: 0.96 }}
          disabled={!valid}
          onClick={() => onAnswer({ display: `${name.trim() || email.trim()} · ${email.trim()}`, name: name.trim(), email: email.trim().toLowerCase() })}
          className={btnPrimary}
        >
          <ContinueLabel />
        </motion.button>
      </Footer>
    </Card>
  )
}

/* ------------------------------------------------------------------ */

function SummaryWidget({ input, onAnswer }: { input: ConfirmSummaryInput; onAnswer: Answer }) {
  const t = useTranslations('OnboardingWidgets')
  return (
    <Card question={input.title} icon="clipboard">
      <motion.dl variants={listVariants} initial="hidden" animate="show" className="divide-y divide-linen border-y border-linen">
        {input.items.map((item, i) => (
          <motion.div key={`${item.label}-${i}`} variants={itemVariants} className="grid grid-cols-[minmax(0,9rem)_1fr] gap-3 py-2 text-sm">
            <dt className="text-charcoal/70">{item.label}</dt>
            <dd>{item.value}</dd>
          </motion.div>
        ))}
      </motion.dl>
      <Footer>
        <button type="button" onClick={() => onAnswer({ display: t('changeAnswer'), confirmed: false })} className={`${btnSecondary} inline-flex items-center gap-2`}>
          <Icon name="pencil" />
          {t('change')}
        </button>
        <motion.button type="button" whileTap={{ scale: 0.96 }} whileHover={{ y: -1 }} onClick={() => onAnswer({ display: t('confirm'), confirmed: true })} className={`${btnPrimary} inline-flex items-center gap-2`}>
          <Icon name="checkCircle" className="text-base" />
          {t('confirm')}
        </motion.button>
      </Footer>
    </Card>
  )
}

/* ------------------------------------------------------------------ */

/** Renders the widget for one pending ask-tool call. */
export function AskWidget({ name, input, onAnswer }: { name: AskToolName; input: unknown; onAnswer: Answer }) {
  switch (name) {
    case 'askChoice':
      return <ChoiceWidget input={input as AskChoiceInput} onAnswer={onAnswer} />
    case 'askDate':
      return <DateWidget input={input as AskDateInput} onAnswer={onAnswer} />
    case 'askNumber':
      return <NumberWidget input={input as AskNumberInput} onAnswer={onAnswer} />
    case 'askAmounts':
      return <AmountsWidget input={input as AskAmountsInput} onAnswer={onAnswer} />
    case 'askContact':
      return <ContactWidget input={input as AskContactInput} onAnswer={onAnswer} />
    case 'confirmSummary':
      return <SummaryWidget input={input as ConfirmSummaryInput} onAnswer={onAnswer} />
  }
}
