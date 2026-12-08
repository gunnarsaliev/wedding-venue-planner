'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'

import { btnPrimary, inputCls, labelCls } from '@/components/ui/styles'

import { registerAction, type RegisterState } from './actions'

const TYPES = [
  {
    value: 'couple',
    title: 'Couple Planning Our Wedding',
    body: 'One shared workspace for the two of you, your families and helpers.',
  },
  {
    value: 'agency',
    title: 'Wedding Planning Agency',
    body: 'Manage many client weddings with your team and vendors.',
  },
] as const

export function RegisterForm({ initialType }: { initialType?: 'couple' | 'agency' }) {
  const [state, action] = useActionState(registerAction, {} as RegisterState)
  const [type, setType] = useState<'couple' | 'agency' | undefined>(
    (state.values?.accountType as 'couple' | 'agency') ?? initialType,
  )
  const v = state.values ?? {}
  const err = (k: string) => state.fieldErrors?.[k]?.[0]

  return (
    <form action={action} noValidate className="space-y-8">
      {state.error && (
        <p role="alert" className="border-l-2 border-red-700/70 bg-red-50/60 px-4 py-3 text-sm text-red-900">
          {state.error}
        </p>
      )}

      <fieldset>
        <legend className={labelCls}>I’m planning as…</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {TYPES.map((t) => (
            <label
              key={t.value}
              className={`cursor-pointer border p-6 transition has-focus-visible:outline-2 has-focus-visible:outline-gold ${
                type === t.value ? 'border-sage bg-sage/5 shadow-[inset_0_0_0_1px_var(--color-sage)]' : 'border-linen bg-white hover:border-gold/60'
              }`}
            >
              <input
                type="radio"
                name="accountType"
                value={t.value}
                checked={type === t.value}
                onChange={() => setType(t.value)}
                className="sr-only"
              />
              <span className="block font-serif text-xl font-medium">{t.title}</span>
              <span className="mt-2 block text-sm text-charcoal/75">{t.body}</span>
            </label>
          ))}
        </div>
        {err('accountType') && <p className="mt-2 text-sm text-red-800">{err('accountType')}</p>}
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field name="name" label="Your name" defaultValue={v.name} error={err('name')} autoComplete="name" />
        <Field name="email" label="Email" type="email" defaultValue={v.email} error={err('email')} autoComplete="email" />
      </div>
      <Field
        name="password"
        label="Password"
        type="password"
        error={err('password')}
        autoComplete="new-password"
        hint="At least 8 characters"
      />
      {type === 'couple' && (
        <Field
          name="weddingTitle"
          label="Wedding name (optional)"
          defaultValue={v.weddingTitle}
          placeholder="Elena & Stefan's Wedding"
        />
      )}
      {type === 'agency' && (
        <Field name="agencyName" label="Agency name" defaultValue={v.agencyName} error={err('agencyName')} autoComplete="organization" />
      )}

      <div className="flex flex-col items-center gap-4 pt-2">
        <Submit />
        <p className="text-sm text-charcoal/75">
          Already have an account?{' '}
          <Link href="/admin/login?redirect=%2Fdashboard" className="text-sage underline decoration-gold/50 underline-offset-4 hover:text-gold">
            Sign in
          </Link>
        </p>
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
      <input
        id={name}
        name={name}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${name}-error` : undefined}
        className={inputCls}
        {...rest}
      />
      {hint && !error && <p className="mt-1.5 text-xs text-charcoal/70">{hint}</p>}
      {error && (
        <p id={`${name}-error`} className="mt-1.5 text-sm text-red-800">
          {error}
        </p>
      )}
    </div>
  )
}

function Submit() {
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={`${btnPrimary} min-w-72`}>
      {pending && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-ivory/40 border-t-ivory" />}
      {pending ? 'Creating your workspace…' : 'Create account'}
    </button>
  )
}
