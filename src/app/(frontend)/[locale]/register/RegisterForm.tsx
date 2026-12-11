'use client'

import NextLink from 'next/link'
import { useLocale, useTranslations } from 'next-intl'
import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'

import { btnPrimary, inputCls, labelCls } from '@/components/ui/styles'
import { loginHref } from '@/i18n/navigation'

import { registerAction, type RegisterState } from './actions'

const TYPES = ['couple', 'agency'] as const

export function RegisterForm({ initialType }: { initialType?: 'couple' | 'agency' }) {
  const t = useTranslations('Register')
  const locale = useLocale()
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
        <legend className={labelCls}>{t('planningAs')}</legend>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {TYPES.map((value) => (
            <label
              key={value}
              className={`cursor-pointer border p-6 transition has-focus-visible:outline-2 has-focus-visible:outline-gold ${
                type === value ? 'border-sage bg-sage/5 shadow-[inset_0_0_0_1px_var(--color-sage)]' : 'border-linen bg-white hover:border-gold/60'
              }`}
            >
              <input
                type="radio"
                name="accountType"
                value={value}
                checked={type === value}
                onChange={() => setType(value)}
                className="sr-only"
              />
              <span className="block font-serif text-xl font-medium">{t(`${value}.title`)}</span>
              <span className="mt-2 block text-sm text-charcoal/75">{t(`${value}.body`)}</span>
            </label>
          ))}
        </div>
        {err('accountType') && <p className="mt-2 text-sm text-red-800">{err('accountType')}</p>}
      </fieldset>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field name="name" label={t('name')} defaultValue={v.name} error={err('name')} autoComplete="name" />
        <Field name="email" label={t('email')} type="email" defaultValue={v.email} error={err('email')} autoComplete="email" />
        {state.emailTaken && (
          <p className="-mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <a href={loginHref(locale, '/dashboard')} className="text-sage underline decoration-gold/50 underline-offset-4 hover:text-gold">
              {t('signInExisting')}
            </a>
            <NextLink href="/admin/forgot" className="text-sage underline decoration-gold/50 underline-offset-4 hover:text-gold">
              {t('forgotPassword')}
            </NextLink>
          </p>
        )}
      </div>
      <Field
        name="password"
        label={t('password')}
        type="password"
        error={err('password')}
        autoComplete="new-password"
        hint={t('passwordHint')}
      />
      {type === 'couple' && (
        <Field
          name="weddingTitle"
          label={t('weddingTitle')}
          defaultValue={v.weddingTitle}
          placeholder={t('weddingTitlePlaceholder')}
        />
      )}
      {type === 'agency' && (
        <Field name="agencyName" label={t('agencyName')} defaultValue={v.agencyName} error={err('agencyName')} autoComplete="organization" />
      )}

      <div className="flex flex-col items-center gap-4 pt-2">
        <Submit />
        <p className="text-sm text-charcoal/75">
          {t('haveAccount')}{' '}
          <a href={loginHref(locale, '/dashboard')} className="text-sage underline decoration-gold/50 underline-offset-4 hover:text-gold">
            {t('signIn')}
          </a>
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
  const t = useTranslations('Register')
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={`${btnPrimary} min-w-72`}>
      {pending && <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-ivory/40 border-t-ivory" />}
      {pending ? t('submitting') : t('submit')}
    </button>
  )
}
