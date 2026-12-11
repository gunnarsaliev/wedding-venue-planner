'use client'

import { useTranslations } from 'next-intl'
import { useActionState } from 'react'

import { btnPrimary, inputCls, labelCls } from '@/components/ui/styles'

import { joinAsCurrentUserAction, joinWithNewAccountAction, type JoinState } from './actions'

function ErrorNote({ text }: { text?: string }) {
  if (!text) return null
  return (
    <p role="alert" className="border-l-2 border-red-700/70 bg-red-50/60 px-4 py-3 text-sm text-red-900">
      {text}
    </p>
  )
}

export function NewAccountForm({ token, name, email }: { token: string; name: string; email: string }) {
  const t = useTranslations('Join')
  const [state, action, pending] = useActionState<JoinState, FormData>(joinWithNewAccountAction.bind(null, token), {})
  const nameError = state.fieldErrors?.name
  const passwordError = state.fieldErrors?.password
  return (
    <form action={action} noValidate className="space-y-6 text-left">
      <ErrorNote text={state.error} />
      <div>
        <label htmlFor="name" className={labelCls}>
          {t('name')}
        </label>
        <input id="name" name="name" autoComplete="name" defaultValue={state.name ?? name} aria-invalid={nameError ? true : undefined} aria-describedby={nameError ? 'name-error' : undefined} className={inputCls} />
        {nameError && (
          <p id="name-error" className="mt-1.5 text-sm text-red-800">
            {nameError}
          </p>
        )}
      </div>
      <div>
        <label htmlFor="email" className={labelCls}>
          {t('email')}
        </label>
        <input id="email" name="email" type="email" autoComplete="username" readOnly value={email} className={`${inputCls} bg-ivory text-charcoal/75`} />
      </div>
      <div>
        <label htmlFor="password" className={labelCls}>
          {t('password')}
        </label>
        <input id="password" name="password" type="password" autoComplete="new-password" aria-invalid={passwordError ? true : undefined} aria-describedby="password-note" className={inputCls} />
        <p id="password-note" className={`mt-1.5 ${passwordError ? 'text-sm text-red-800' : 'text-xs text-charcoal/70'}`}>
          {passwordError ?? t('passwordHint')}
        </p>
      </div>
      <button type="submit" disabled={pending} className={`${btnPrimary} w-full`}>
        {pending ? t('joining') : t('createAndJoin')}
      </button>
    </form>
  )
}

export function JoinButton({ token }: { token: string }) {
  const t = useTranslations('Join')
  const [state, action, pending] = useActionState<JoinState>(() => joinAsCurrentUserAction(token), {})
  return (
    <form action={action} className="space-y-4">
      <ErrorNote text={state.error} />
      <button type="submit" disabled={pending} className={`${btnPrimary} min-w-64`}>
        {pending ? t('joining') : t('join')}
      </button>
    </form>
  )
}
