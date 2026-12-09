'use client'

import { useTranslations } from 'next-intl'
import React, { useActionState, useEffect, useRef, useState } from 'react'
import { useFormStatus } from 'react-dom'

import { optionLabel } from '@/i18n/options'
import { VENUE_TYPES } from '@/lib/venue-options'

import { submitVenue } from './actions'
import type { VenueIntakeState } from './schema'

const initialState: VenueIntakeState = { status: 'idle' }

/** Remounts the form on "submit another" so all state resets cleanly. */
export function VenueIntake({ slug }: { slug: string }) {
  const [formKey, setFormKey] = useState(0)
  return <IntakeForm key={formKey} slug={slug} onReset={() => setFormKey((k) => k + 1)} />
}

type Ctx = {
  values: Record<string, string>
  errors: Partial<Record<string, string[]>>
}

const FormCtx = React.createContext<Ctx>({ values: {}, errors: {} })

function IntakeForm({ slug, onReset }: { slug: string; onReset: () => void }) {
  const t = useTranslations('VenueIntake')
  const tOpt = useTranslations('Options')
  const [state, formAction] = useActionState(submitVenue.bind(null, slug), initialState)
  const summaryRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (state.status === 'error') {
      summaryRef.current?.focus()
      summaryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
    if (state.status === 'success') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [state])

  if (state.status === 'success') {
    return <Confirmation venueName={state.venueName} onReset={onReset} />
  }

  const ctx: Ctx =
    state.status === 'error'
      ? { values: state.values, errors: state.fieldErrors }
      : { values: {}, errors: {} }

  return (
    <FormCtx.Provider value={ctx}>
      <form action={formAction} noValidate className="space-y-10">
        {state.status === 'error' && (
          <div
            ref={summaryRef}
            tabIndex={-1}
            role="alert"
            className="border-l-2 border-red-700/70 bg-red-50/60 px-5 py-4 text-sm text-red-900 outline-none"
          >
            {state.message}
          </div>
        )}

        {/* Honeypot: hidden from people, tempting to bots */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label>
            Fax
            <input type="text" name="company_fax" tabIndex={-1} autoComplete="off" />
          </label>
        </div>

        <Section number="01" title={t('sections.contact')}>
          <TextField name="name" label={t('fields.name')} required autoComplete="organization" />
          <div className="grid gap-6 sm:grid-cols-2">
            <SelectField name="venueType" label={t('fields.venueType')} required options={VENUE_TYPES.map((v) => ({ value: v, label: optionLabel(tOpt, 'venueType', v) }))} />
            <TextField name="city" label={t('fields.city')} required autoComplete="address-level2" />
          </div>
          <TextField name="address" label={t('fields.address')} autoComplete="street-address" />
          <TextField
            name="website"
            label={t('fields.website')}
            type="url"
            inputMode="url"
            placeholder="www.venue.com"
          />
          <div className="grid gap-6 sm:grid-cols-3">
            <TextField name="contactName" label={t('fields.contactName')} autoComplete="name" />
            <TextField name="contactEmail" label={t('fields.contactEmail')} type="email" autoComplete="email" />
            <TextField name="contactPhone" label={t('fields.contactPhone')} type="tel" autoComplete="tel" />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField name="minGuests" label={t('fields.minGuests')} type="number" inputMode="numeric" min={0} />
            <TextField name="maxGuests" label={t('fields.maxGuests')} type="number" inputMode="numeric" min={0} />
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <TextField
              name="pricePerPerson"
              label={t('fields.pricePerPerson')}
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              hint={t('fields.pricePerPersonHint')}
            />
            <TextField
              name="venueRentalFee"
              label={t('fields.venueRentalFee')}
              type="number"
              inputMode="decimal"
              min={0}
              step="0.01"
              hint={t('fields.venueRentalFeeHint')}
            />
          </div>
        </Section>

        <Section number="02" title={t('sections.food')}>
          <Toggle name="hasCakeCuttingFee" label={t('fields.hasCakeCuttingFee')}>
            <TextField name="cakeCuttingFeeDetails" label={t('fields.cakeCuttingFeeDetails')} />
          </Toggle>
          <Toggle name="outsideAlcoholAllowed" label={t('fields.outsideAlcoholAllowed')}>
            <TextField name="corkageFeePerBottle" label={t('fields.corkageFeePerBottle')} />
          </Toggle>
          <TextField name="menuTastingTiming" label={t('fields.menuTastingTiming')} />
        </Section>

        <Section number="03" title={t('sections.ceremony')}>
          <Toggle
            name="hasOutdoorCeremonySpace"
            label={t('fields.hasOutdoorCeremonySpace')}
          >
            <TextField name="outdoorCeremonyCost" label={t('fields.outdoorCeremonyCost')} />
          </Toggle>
          <Toggle name="decorationIncluded" label={t('fields.decorationIncluded')}>
            <TextAreaField name="decorationDetails" label={t('fields.decorationDetails')} />
          </Toggle>
          <Toggle
            name="worksWithProDecorators"
            label={t('fields.worksWithProDecorators')}
          >
            <TextAreaField name="decoratorNotes" label={t('fields.decoratorNotes')} />
          </Toggle>
        </Section>

        <Section number="04" title={t('sections.contracts')}>
          <Toggle name="contractSigned" label={t('fields.contractSigned')} />
          <TextAreaField
            name="contractNotes"
            label={t('fields.contractNotes')}
          />
          <TextAreaField
            name="communicationMethod"
            label={t('fields.communicationMethod')}
            hint={t('fields.communicationMethodHint')}
          />
          <TextField
            name="finalGuestCountDeadline"
            label={t('fields.finalGuestCountDeadline')}
            placeholder={t('fields.finalGuestCountDeadlinePlaceholder')}
          />
        </Section>

        <Section number="05" title={t('sections.accommodation')}>
          <TextField name="checkInTime" label={t('fields.checkInTime')} placeholder={t('fields.checkInTimePlaceholder')} />
          <Toggle
            name="hasGuestAccommodationDiscount"
            label={t('fields.hasGuestAccommodationDiscount')}
          >
            <TextField
              name="accommodationDiscountDetails"
              label={t('fields.accommodationDiscountDetails')}
            />
          </Toggle>
        </Section>

        <div className="flex flex-col items-center gap-4 border-t border-linen pt-10">
          <SubmitButton />
          <p className="text-center text-xs text-charcoal/70">
            {t('footnote')}
          </p>
        </div>
      </form>
    </FormCtx.Provider>
  )
}

/* ---------- Building blocks ---------- */

function Section({
  number,
  title,
  children,
}: {
  number: string
  title: string
  children: React.ReactNode
}) {
  return (
    <fieldset className="border border-linen bg-paper px-6 py-8 sm:px-10 sm:py-10">
      <legend className="flex items-baseline gap-3 bg-ivory px-3">
        <span className="font-serif text-lg text-gold italic">{number}</span>
        <span className="font-serif text-2xl font-medium sm:text-3xl">{title}</span>
      </legend>
      <div className="space-y-6 pt-2">{children}</div>
    </fieldset>
  )
}

const inputBase =
  'mt-2 block w-full rounded-none border bg-white px-4 py-3 text-[15px] text-charcoal placeholder:text-charcoal/50 transition focus:outline-none focus:ring-3'
const inputOk = 'border-charcoal/25 focus:border-sage focus:ring-sage/20'
const inputErr = 'border-red-700/60 focus:border-red-700 focus:ring-red-700/15'

function useField(name: string) {
  const { values, errors } = React.useContext(FormCtx)
  const error = errors[name]?.[0]
  return {
    defaultValue: values[name] ?? '',
    error,
    describedBy: [error ? `${name}-error` : null, `${name}-hint`].filter(Boolean).join(' '),
  }
}

function Label({ name, label, required }: { name: string; label: string; required?: boolean }) {
  return (
    <label htmlFor={name} className="block text-xs font-medium tracking-[0.12em] uppercase">
      {label}
      {required && (
        <span className="ml-1 text-gold" aria-hidden="true">
          *
        </span>
      )}
    </label>
  )
}

function Help({ name, hint, error }: { name: string; hint?: string; error?: string }) {
  return (
    <>
      {hint && (
        <p id={`${name}-hint`} className="mt-1.5 text-xs text-charcoal/70">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} className="mt-1.5 text-sm text-red-800">
          {error}
        </p>
      )}
    </>
  )
}

type TextFieldProps = {
  name: string
  label: string
  hint?: string
  required?: boolean
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'name' | 'defaultValue'>

function TextField({ name, label, hint, required, type = 'text', ...rest }: TextFieldProps) {
  const { defaultValue, error, describedBy } = useField(name)
  return (
    <div>
      <Label name={name} label={label} required={required} />
      <input
        id={name}
        name={name}
        type={type}
        defaultValue={defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        aria-required={required || undefined}
        className={`${inputBase} ${error ? inputErr : inputOk}`}
        {...rest}
      />
      <Help name={name} hint={hint} error={error} />
    </div>
  )
}

function TextAreaField({ name, label, hint }: { name: string; label: string; hint?: string }) {
  const { defaultValue, error, describedBy } = useField(name)
  return (
    <div>
      <Label name={name} label={label} />
      <textarea
        id={name}
        name={name}
        rows={4}
        defaultValue={defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${inputBase} ${error ? inputErr : inputOk} resize-y`}
      />
      <Help name={name} hint={hint} error={error} />
    </div>
  )
}

function SelectField({
  name,
  label,
  options,
  required,
}: {
  name: string
  label: string
  options: { value: string; label: string }[]
  required?: boolean
}) {
  const t = useTranslations('VenueIntake')
  const { defaultValue, error, describedBy } = useField(name)
  return (
    <div>
      <Label name={name} label={label} required={required} />
      <select
        id={name}
        name={name}
        defaultValue={defaultValue}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        aria-required={required || undefined}
        className={`${inputBase} ${error ? inputErr : inputOk} appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8' fill='none'%3E%3Cpath stroke='%236B7A68' stroke-width='1.5' d='m1 1 5 5 5-5'/%3E%3C/svg%3E")] bg-[length:12px_8px] bg-[right_1rem_center] bg-no-repeat pr-10`}
      >
        <option value="" disabled>
          {t('select')}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <Help name={name} error={error} />
    </div>
  )
}

/** Yes/no question; reveals follow-up fields when checked. */
function Toggle({
  name,
  label,
  children,
}: {
  name: string
  label: string
  children?: React.ReactNode
}) {
  const { values } = React.useContext(FormCtx)
  const [checked, setChecked] = useState(values[name] === 'on')
  return (
    <div className="border-l border-gold/40 pl-5">
      <label className="flex cursor-pointer items-start gap-3">
        <input
          type="checkbox"
          name={name}
          checked={checked}
          onChange={(e) => setChecked(e.target.checked)}
          className="mt-0.5 size-5 shrink-0 cursor-pointer accent-sage"
        />
        <span className="font-serif text-lg leading-snug">{label}</span>
      </label>
      {children && checked && <div className="mt-4 space-y-4">{children}</div>}
    </div>
  )
}

function SubmitButton() {
  const t = useTranslations('VenueIntake')
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      aria-busy={pending}
      className="inline-flex min-w-72 items-center justify-center gap-3 bg-sage px-10 py-4 text-xs tracking-[0.22em] text-ivory uppercase transition hover:bg-sage-dark focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-gold disabled:cursor-wait disabled:opacity-70"
    >
      {pending && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-ivory/40 border-t-ivory"
        />
      )}
      {pending ? t('sending') : t('submit')}
    </button>
  )
}

function Confirmation({ venueName, onReset }: { venueName: string; onReset: () => void }) {
  const t = useTranslations('VenueIntake')
  return (
    <div
      role="status"
      className="border border-gold/40 bg-paper px-8 py-16 text-center shadow-[0_0_0_6px_var(--color-paper),0_0_0_7px_rgba(181,154,107,0.25)]"
    >
      <svg viewBox="0 0 64 40" width="72" height="45" className="mx-auto" aria-hidden="true">
        <g fill="none" stroke="#B59A6B" strokeWidth="1.6">
          <circle cx="25" cy="22" r="12" />
          <circle cx="39" cy="22" r="12" />
        </g>
      </svg>
      <p className="mt-6 text-xs tracking-[0.35em] text-sage uppercase">{t('thankYou')}</p>
      <h2 className="mt-3 font-serif text-4xl font-medium">{t('received')}</h2>
      <div className="mx-auto my-6 h-px w-12 bg-gold" />
      <p className="mx-auto max-w-md font-serif text-lg leading-relaxed text-charcoal/75">
        {t.rich('receivedBody', {
          venue: venueName,
          em: (chunks) => <span className="text-charcoal italic">{chunks}</span>,
        })}
      </p>
      <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex min-w-56 items-center justify-center bg-sage px-8 py-4 text-xs tracking-[0.2em] text-ivory uppercase transition hover:bg-sage-dark"
        >
          {t('submitAnother')}
        </button>
      </div>
    </div>
  )
}
