'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useActionState, useEffect, useMemo, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'

import { EASE_OUT } from '@/components/motion'

import { btnPrimary, btnSecondary, eyebrowCls, inputCls, labelCls } from '@/components/ui/styles'
import {
  CURRENCIES,
  EXPENSE_CATEGORIES,
  ONBOARDING_FUNDING_SOURCES,
  PRIORITIES,
} from '@/lib/constants'

import { completeOnboardingAction, type OnboardingState } from './actions'

type WeddingSeed = {
  id: number
  title: string
  weddingDate: string
  city: string
  estimatedGuests: number | null
  currency: string
} | null

const STEPS = [
  { title: 'Event Foundations', blurb: 'The essentials of your celebration.' },
  { title: 'Funding & Initial Budget', blurb: 'Who is contributing, and where you expect to spend.' },
  { title: 'Wedding Elements & Priorities', blurb: 'We’ll tailor your checklist to what matters to you.' },
  { title: 'Partner & Team Invites', blurb: 'Bring your partner or coordinator into the workspace.' },
] as const

const STEP_FIELDS: string[][] = [
  ['title', 'weddingDate', 'city', 'estimatedGuests', 'currency'],
  [...ONBOARDING_FUNDING_SOURCES.map((f) => `funding_${f.key}`), ...EXPENSE_CATEGORIES.map((_, i) => `target_${i}`)],
  [],
  ['partnerName', 'partnerEmail', 'coordinatorName', 'coordinatorEmail'],
]

export function OnboardingWizard({ wedding, agencyMode }: { wedding: WeddingSeed; agencyMode: boolean }) {
  const [step, setStep] = useState(0)
  const [state, action] = useActionState(async (prev: OnboardingState, formData: FormData) => {
    const result = await completeOnboardingAction(prev, formData)
    // Jump to the first step with a server-side error
    const keys = Object.keys(result.fieldErrors ?? {})
    const idx = STEP_FIELDS.findIndex((fields) => fields.some((f) => keys.includes(f)))
    if (idx >= 0) setStep(idx)
    return result
  }, {} as OnboardingState)
  const [title, setTitle] = useState(wedding?.title ?? '')
  const [titleError, setTitleError] = useState<string | null>(null)
  const [currency, setCurrency] = useState(wedding?.currency ?? 'EUR')
  const [funding, setFunding] = useState<Record<string, string>>({})
  const headingRef = useRef<HTMLHeadingElement>(null)

  const totalFunding = useMemo(
    () => Object.values(funding).reduce((sum, v) => sum + (Number(v.replace(/[,\s]/g, '')) || 0), 0),
    [funding],
  )
  const fmt = (n: number) =>
    new Intl.NumberFormat('en-GB', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n)

  useEffect(() => {
    headingRef.current?.focus()
  }, [step])

  const err = (k: string) => state.fieldErrors?.[k]?.[0]

  const next = () => {
    if (step === 0 && title.trim().length < 2) {
      setTitleError(agencyMode ? 'Please name this client wedding' : 'Please name your wedding')
      return
    }
    setTitleError(null)
    setStep((s) => Math.min(s + 1, STEPS.length - 1))
  }

  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 sm:px-6 sm:pt-14">
      <header className="text-center">
        <p className={eyebrowCls}>{agencyMode ? 'New client wedding' : 'Welcome — let’s set things up'}</p>
        <h1 className="mt-4 font-serif text-4xl font-medium sm:text-5xl">
          {agencyMode ? 'Onboard a client wedding' : 'Your wedding, step by step'}
        </h1>
      </header>

      {/* Progress */}
      <ol className="mt-10 grid grid-cols-4 gap-2" aria-label="Onboarding progress">
        {STEPS.map((s, i) => (
          <li key={s.title} aria-current={i === step ? 'step' : undefined}>
            <div className="h-1 overflow-hidden bg-linen">
              <motion.div className="h-full origin-left bg-gold" initial={false} animate={{ scaleX: i <= step ? 1 : 0 }} transition={{ duration: 0.5, ease: EASE_OUT }} />
            </div>
            <p className={`mt-2 hidden text-[11px] tracking-[0.15em] uppercase sm:block ${i === step ? 'font-medium text-charcoal' : 'text-charcoal/75'}`}>
              {i + 1}. {s.title}
            </p>
          </li>
        ))}
      </ol>

      <form
        action={action}
        noValidate
        onKeyDown={(e) => {
          // Enter moves forward instead of submitting early
          if (e.key === 'Enter' && step < STEPS.length - 1 && (e.target as HTMLElement).tagName === 'INPUT') {
            e.preventDefault()
            next()
          }
        }}
        className="mt-6 border border-linen bg-paper p-5 shadow-[0_8px_24px_-18px_rgb(35_33_32/0.25)] sm:mt-8 sm:p-10"
      >
        {wedding && <input type="hidden" name="weddingId" value={wedding.id} />}

        <div className="mb-8">
          <p className="font-serif text-lg text-gold italic">Step {step + 1} of 4</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div key={step} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25, ease: EASE_OUT }}>
              <h2 ref={headingRef} tabIndex={-1} className="font-serif text-3xl font-medium outline-none">
                {STEPS[step].title}
              </h2>
              <p className="mt-1 text-sm text-charcoal/75">{STEPS[step].blurb}</p>
            </motion.div>
          </AnimatePresence>
        </div>

        {state.error && (
          <p role="alert" className="mb-6 border-l-2 border-red-700/70 bg-red-50/60 px-4 py-3 text-sm text-red-900">
            {state.error}
          </p>
        )}

        {/* Step 1 — Event foundations */}
        <motion.section hidden={step !== 0} initial={false} animate={step === 0 ? { opacity: 1, x: 0 } : { opacity: 0, x: step > 0 ? -24 : 24 }} transition={{ duration: 0.4, ease: EASE_OUT }} className="space-y-6">
          <div>
            <label htmlFor="title" className={labelCls}>
              Couple names / wedding title
            </label>
            <input
              id="title"
              name="title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Elena & Stefan's Wedding"
              aria-invalid={titleError || err('title') ? true : undefined}
              className={inputCls}
            />
            {(titleError || err('title')) && <p className="mt-1.5 text-sm text-red-800">{titleError || err('title')}</p>}
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <Input name="weddingDate" label="Target wedding date" type="date" defaultValue={wedding?.weddingDate?.slice(0, 10)} error={err('weddingDate')} />
            <Input name="city" label="City / region" defaultValue={wedding?.city} error={err('city')} placeholder="Plovdiv" />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <Input
              name="estimatedGuests"
              label="Estimated guest count"
              type="number"
              min={0}
              inputMode="numeric"
              defaultValue={wedding?.estimatedGuests ?? undefined}
              error={err('estimatedGuests')}
              placeholder="120"
            />
            <div>
              <label htmlFor="currency" className={labelCls}>
                Currency
              </label>
              <select id="currency" name="currency" value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputCls}>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </motion.section>

        {/* Step 2 — Funding */}
        <motion.section hidden={step !== 1} initial={false} animate={step === 1 ? { opacity: 1, x: 0 } : { opacity: 0, x: step > 1 ? -24 : 24 }} transition={{ duration: 0.4, ease: EASE_OUT }} className="space-y-10">
          <div>
            <h3 className="font-serif text-xl font-medium">Pledged funding</h3>
            <p className="mt-1 text-sm text-charcoal/75">Leave blank anyone who isn’t contributing.</p>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              {ONBOARDING_FUNDING_SOURCES.map(({ key, source }) => (
                <Input
                  key={key}
                  name={`funding_${key}`}
                  label={source}
                  type="number"
                  min={0}
                  inputMode="decimal"
                  placeholder="0"
                  value={funding[key] ?? ''}
                  onChange={(e) => setFunding((f) => ({ ...f, [key]: e.target.value }))}
                  error={err(`funding_${key}`)}
                />
              ))}
              <div className="flex flex-col justify-end border border-gold/40 bg-ivory px-5 py-4" aria-live="polite">
                <span className="text-[10px] tracking-[0.25em] text-sage uppercase">Total funding</span>
                <span className="font-serif text-3xl font-medium">{fmt(totalFunding)}</span>
              </div>
            </div>
          </div>
          <details className="group border-t border-linen pt-6">
            <summary className="cursor-pointer list-none font-serif text-xl font-medium">
              Target estimates by category <span className="text-sm text-charcoal/70 italic">(optional)</span>
              <span className="ml-2 text-gold transition group-open:rotate-45 inline-block">+</span>
            </summary>
            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              {EXPENSE_CATEGORIES.map((category, i) => (
                <Input key={category} name={`target_${i}`} label={category} type="number" min={0} inputMode="decimal" placeholder="0" error={err(`target_${i}`)} />
              ))}
            </div>
          </details>
        </motion.section>

        {/* Step 3 — Priorities */}
        <motion.section hidden={step !== 2} initial={false} animate={step === 2 ? { opacity: 1, x: 0 } : { opacity: 0, x: step > 2 ? -24 : 24 }} transition={{ duration: 0.4, ease: EASE_OUT }}>
          <fieldset>
            <legend className="sr-only">Wedding elements</legend>
            <div className="grid gap-4 sm:grid-cols-2">
              {PRIORITIES.map((p) => (
                <label
                  key={p.value}
                  className="group relative flex cursor-pointer items-start gap-4 border border-linen bg-white p-5 transition hover:border-gold/60 has-checked:border-sage has-checked:bg-sage/5 has-focus-visible:outline-2 has-focus-visible:outline-gold"
                >
                  <input type="checkbox" name="priorities" value={p.value} className="peer sr-only" />
                  <span
                    aria-hidden
                    className="mt-1 flex size-5 shrink-0 items-center justify-center border border-charcoal/30 text-[11px] text-ivory peer-checked:border-sage peer-checked:bg-sage"
                  >
                    ✓
                  </span>
                  <span>
                    <span className="block font-serif text-lg font-medium">{p.label}</span>
                    <span className="block text-sm text-charcoal/75">{p.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </motion.section>

        {/* Step 4 — Invites */}
        <motion.section hidden={step !== 3} initial={false} animate={step === 3 ? { opacity: 1, x: 0 } : { opacity: 0, x: step > 3 ? -24 : 24 }} transition={{ duration: 0.4, ease: EASE_OUT }} className="space-y-8">
          <div>
            <h3 className="font-serif text-xl font-medium">{agencyMode ? 'Couple contact' : 'Your partner'}</h3>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <Input name="partnerName" label="Name" error={err('partnerName')} />
              <Input name="partnerEmail" label="Email" type="email" error={err('partnerEmail')} />
            </div>
          </div>
          <div>
            <h3 className="font-serif text-xl font-medium">Coordinator or helper</h3>
            <div className="mt-4 grid gap-5 sm:grid-cols-2">
              <Input name="coordinatorName" label="Name" error={err('coordinatorName')} />
              <Input name="coordinatorEmail" label="Email" type="email" error={err('coordinatorEmail')} />
            </div>
          </div>
          <p className="text-sm text-charcoal/75">
            We’ll add them to this wedding. New accounts can set their password with “Forgot
            password” on the sign-in page.
          </p>
        </motion.section>

        <div className="mt-10 flex flex-col-reverse items-stretch justify-between gap-3 border-t border-linen pt-8 sm:flex-row sm:items-center">
          <button type="button" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0} className={`${btnSecondary} ${step === 0 ? 'hidden sm:invisible sm:inline-flex' : ''}`}>
            ← Back
          </button>
          {step < STEPS.length - 1 ? (
            <button type="button" onClick={next} className={btnPrimary}>
              Continue →
            </button>
          ) : (
            <Finish />
          )}
        </div>
      </form>
    </div>
  )
}

function Input({
  name,
  label,
  error,
  ...rest
}: { name: string; label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={name} className={labelCls}>
        {label}
      </label>
      <input id={name} name={name} aria-invalid={error ? true : undefined} className={inputCls} {...rest} />
      {error && <p className="mt-1.5 text-sm text-red-800">{error}</p>}
    </div>
  )
}

function Finish() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={btnPrimary}>
      {pending && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-ivory/40 border-t-ivory" />}
      {pending ? 'Preparing your workspace…' : 'Complete setup'}
    </button>
  )
}
