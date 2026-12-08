'use client'

import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'

import { Rings } from '@/components/ui/Rings'
import { btnPrimary, btnSecondary, inputCls, labelCls } from '@/components/ui/styles'
import { GUEST_TYPES } from '@/lib/constants'

import { submitRsvp, type RsvpState } from './actions'

export function RsvpForm({ slug }: { slug: string }) {
  const [key, setKey] = useState(0)
  return <Inner key={key} slug={slug} onReset={() => setKey((k) => k + 1)} />
}

function Inner({ slug, onReset }: { slug: string; onReset: () => void }) {
  const [state, action] = useActionState(submitRsvp.bind(null, slug), { status: 'idle' } as RsvpState)
  const values = state.status === 'error' ? state.values : {}
  const errors = state.status === 'error' ? state.fieldErrors : {}
  const [attending, setAttending] = useState(values.rsvpStatus ?? '')

  if (state.status === 'success') {
    return (
      <div role="status" className="border border-gold/40 bg-paper px-8 py-14 text-center">
        <Rings className="mx-auto text-gold" size={64} />
        <h2 className="mt-6 font-serif text-4xl font-medium">
          {state.attending ? `See you there, ${state.name}!` : `Thank you, ${state.name}`}
        </h2>
        <p className="mx-auto mt-4 max-w-md font-serif text-lg text-charcoal/70">
          {state.attending
            ? 'Your RSVP is saved. We can’t wait to celebrate with you.'
            : 'We’ll miss you. Thank you for letting us know.'}
        </p>
        <button type="button" onClick={onReset} className={`${btnSecondary} mt-8`}>
          RSVP for another guest
        </button>
      </div>
    )
  }

  const err = (k: string) => errors[k]?.[0]

  return (
    <form action={action} noValidate className="space-y-6 border border-linen bg-paper p-5 shadow-[0_8px_24px_-18px_rgb(35_33_32/0.25)] sm:p-10">
      {state.status === 'error' && (
        <p role="alert" className="border-l-2 border-red-700/70 bg-red-50/60 px-4 py-3 text-sm text-red-900">
          {state.message}
        </p>
      )}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <input type="text" name="website_url" tabIndex={-1} autoComplete="off" />
      </div>

      <fieldset>
        <legend className={labelCls}>Will you attend?</legend>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {[
            ['Attending', 'Joyfully accepts'],
            ['Declined', 'Regretfully declines'],
          ].map(([value, label]) => (
            <label
              key={value}
              className="cursor-pointer border border-linen bg-white px-4 py-4 text-center font-serif text-lg transition hover:border-gold/60 has-checked:border-sage has-checked:bg-sage/5 has-focus-visible:outline-2 has-focus-visible:outline-gold"
            >
              <input
                type="radio"
                name="rsvpStatus"
                value={value}
                checked={attending === value}
                onChange={() => setAttending(value)}
                className="sr-only"
              />
              {label}
            </label>
          ))}
        </div>
        {err('rsvpStatus') && <p className="mt-1.5 text-sm text-red-800">{err('rsvpStatus')}</p>}
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field name="fullName" label="Full name" defaultValue={values.fullName} error={err('fullName')} autoComplete="name" />
        <Field name="email" label="Email" type="email" defaultValue={values.email} error={err('email')} autoComplete="email" hint="To update your RSVP later" />
      </div>

      {attending !== 'Declined' && (
        <>
          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <label htmlFor="guestType" className={labelCls}>
                Guest
              </label>
              <select id="guestType" name="guestType" defaultValue={values.guestType ?? 'Adult'} className={inputCls}>
                {GUEST_TYPES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <Field name="dietaryRestrictions" label="Dietary requirements" defaultValue={values.dietaryRestrictions} placeholder="Vegetarian, nut allergy…" />
          </div>
          <Field name="songRequest" label="A song that will get you dancing" defaultValue={values.songRequest} />
          <label className="flex cursor-pointer items-center gap-3">
            <input type="checkbox" name="needsAccommodation" defaultChecked={values.needsAccommodation === 'on'} className="size-5 accent-sage" />
            <span className="font-serif text-lg">I’ll need accommodation</span>
          </label>
        </>
      )}

      <div className="pt-4 text-center">
        <Submit />
      </div>
    </form>
  )
}

function Field({
  name,
  label,
  error,
  hint,
  ...rest
}: { name: string; label: string; error?: string; hint?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <div>
      <label htmlFor={name} className={labelCls}>
        {label}
      </label>
      <input id={name} name={name} aria-invalid={error ? true : undefined} className={inputCls} {...rest} />
      {hint && !error && <p className="mt-1.5 text-xs text-charcoal/70">{hint}</p>}
      {error && <p className="mt-1.5 text-sm text-red-800">{error}</p>}
    </div>
  )
}

function Submit() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={`${btnPrimary} min-w-64`}>
      {pending && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-ivory/40 border-t-ivory" />}
      {pending ? 'Sending…' : 'Send RSVP'}
    </button>
  )
}
