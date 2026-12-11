'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useTranslations } from 'next-intl'
import { useActionState, useState } from 'react'

import { Icon } from '@/components/ui/Icon'
import { btnPrimary, inputCls, labelCls } from '@/components/ui/styles'
import { Link } from '@/i18n/navigation'

import { contactAction, type ContactState } from './actions'

export function ContactForm() {
  const t = useTranslations('Site.contact')
  const [state, action, pending] = useActionState(contactAction, {} as ContactState)
  // Bumped to remount (clear) the form after "send another"
  const [round, setRound] = useState(0)
  const [dismissed, setDismissed] = useState(-1)
  const sent = state.ok && dismissed !== round

  const field = (name: 'name' | 'email' | 'subject', type = 'text', autoComplete?: string) => {
    const error = state.fieldErrors?.[name]?.[0]
    return (
      <div>
        <label htmlFor={`contact-${name}`} className={labelCls}>
          {t(name)}
        </label>
        <input
          id={`contact-${name}`}
          name={name}
          type={type}
          required
          autoComplete={autoComplete}
          defaultValue={state.values?.[name]}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `contact-${name}-error` : undefined}
          className={`${inputCls} mt-2`}
        />
        {error && (
          <p id={`contact-${name}-error`} className="mt-1.5 text-sm text-red-800">
            {error}
          </p>
        )}
      </div>
    )
  }
  const messageError = state.fieldErrors?.message?.[0]

  return (
    <AnimatePresence mode="wait" initial={false}>
      {sent ? (
        <motion.div
          key="sent"
          role="status"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          className="border border-linen bg-paper p-8 text-center"
        >
          <motion.span initial={{ scale: 0 }} animate={{ scale: [0, 1.25, 1] }} transition={{ duration: 0.5 }} className="inline-flex text-4xl text-sage">
            <Icon name="checkCircle" />
          </motion.span>
          <h2 className="mt-3 font-serif text-2xl">{t('successTitle')}</h2>
          <p className="mt-2 text-charcoal/75">{t('successBody', { email: state.email ?? '' })}</p>
          <button
            type="button"
            onClick={() => {
              setDismissed(round)
              setRound((r) => r + 1)
            }}
            className="mt-6 text-sm text-sage underline decoration-gold/50 underline-offset-4 hover:text-gold"
          >
            {t('another')}
          </button>
        </motion.div>
      ) : (
        <motion.form key={`form-${round}`} action={action} noValidate initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-5">
          {state.error && (
            <p role="alert" className="flex items-center gap-2 border-l-2 border-red-700/70 bg-red-50/60 px-4 py-3 text-sm text-red-900">
              <Icon name="warning" />
              {state.error}
            </p>
          )}
          <div className="grid gap-5 sm:grid-cols-2">
            {field('name', 'text', 'name')}
            {field('email', 'email', 'email')}
          </div>
          {field('subject')}
          <div>
            <label htmlFor="contact-message" className={labelCls}>
              {t('message')}
            </label>
            <textarea
              id="contact-message"
              name="message"
              required
              rows={6}
              maxLength={5000}
              defaultValue={state.values?.message}
              aria-invalid={messageError ? true : undefined}
              aria-describedby={messageError ? 'contact-message-error' : undefined}
              className={`${inputCls} mt-2 resize-y`}
            />
            {messageError && (
              <p id="contact-message-error" className="mt-1.5 text-sm text-red-800">
                {messageError}
              </p>
            )}
          </div>
          {/* Honeypot: hidden from people and assistive tech */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label htmlFor="contact-website">{t('website')}</label>
            <input id="contact-website" name="website" type="text" tabIndex={-1} autoComplete="off" />
          </div>
          <p className="text-xs text-charcoal/65">
            {t.rich('privacyNote', {
              link: (chunks) => (
                <Link href="/privacy" className="text-sage underline hover:text-gold">
                  {chunks}
                </Link>
              ),
            })}
          </p>
          <button type="submit" disabled={pending} className={`${btnPrimary} group inline-flex items-center gap-2 disabled:opacity-60`}>
            {pending ? t('sending') : t('send')}
            <Icon name="send" className="transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </button>
        </motion.form>
      )}
    </AnimatePresence>
  )
}
