'use client'

import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport, getToolName, isToolUIPart, type UIMessage } from 'ai'
import { AnimatePresence, motion } from 'motion/react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'

import { RichText } from '@/components/ai/RichText'
import { EASE_OUT } from '@/components/motion'
import { eyebrowCls } from '@/components/ui/styles'
import { Link } from '@/i18n/navigation'

import { selectWeddingAction } from '../actions'

type Props = {
  userName: string
  agencyMode: boolean
  newClient: boolean
  /** Title of the not-yet-onboarded wedding being finished, if any. */
  knownTitle: string | null
}

type CompleteResult = { ok: true; weddingId: number } | { ok: false; error: string }

/** The completeOnboarding tool result in a message, if Eve has called it. */
function completion(message: UIMessage): { state: 'running' | 'done' | 'failed'; weddingId?: number } | null {
  for (const part of message.parts) {
    if (!isToolUIPart(part) || getToolName(part) !== 'completeOnboarding') continue
    if (part.state === 'output-error') return { state: 'failed' }
    if (part.state !== 'output-available') return { state: 'running' }
    const out = part.output as CompleteResult
    return out.ok ? { state: 'done', weddingId: out.weddingId } : { state: 'failed' }
  }
  return null
}

/** Conversational onboarding: Eve asks the setup questions, then creates the workspace. */
export function OnboardingChat({ userName, agencyMode, newClient, knownTitle }: Props) {
  const t = useTranslations('OnboardingChat')
  const locale = useLocale()
  const [input, setInput] = useState('')
  const [, startTransition] = useTransition()
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const openedId = useRef<number | null>(null)

  const firstName = userName.split(' ')[0]
  const greeting = knownTitle
    ? t('greetingKnown', { name: firstName, title: knownTitle })
    : agencyMode
      ? t('greetingAgency', { name: firstName })
      : t('greetingCouple', { name: firstName })

  const { messages, sendMessage, status, stop, error, regenerate } = useChat({
    id: `onboarding-${newClient ? 'client' : 'own'}`,
    transport: new DefaultChatTransport({ api: '/api/onboarding/chat', body: { locale, newClient } }),
    messages: [{ id: 'greeting', role: 'assistant', parts: [{ type: 'text', text: greeting }] }] as UIMessage[],
  })

  const busy = status === 'submitted' || status === 'streaming'
  const result = useMemo(() => [...messages].reverse().map(completion).find(Boolean) ?? null, [messages])
  const last = messages[messages.length - 1]
  const lastText = last?.role === 'assistant' ? last.parts.map((p) => (p.type === 'text' ? p.text : '')).join('') : ''
  // A bullet list from Eve is the summary she asks to confirm
  const awaitingConfirm = !busy && !result && /^\s*[-*•]\s+/m.test(lastText)

  // Once the workspace exists, make it the active wedding and open the dashboard
  useEffect(() => {
    if (result?.state !== 'done' || !result.weddingId || openedId.current === result.weddingId || busy) return
    openedId.current = result.weddingId
    const fd = new FormData()
    fd.set('weddingId', String(result.weddingId))
    const timer = setTimeout(() => startTransition(() => selectWeddingAction(fd)), 1600)
    return () => clearTimeout(timer)
  }, [result, busy])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, status])

  useEffect(() => {
    if (!busy) inputRef.current?.focus()
  }, [busy])

  const send = (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || busy || result?.state === 'done') return
    sendMessage({ text: trimmed })
    setInput('')
  }

  const done = result?.state === 'done'

  return (
    <div className="mx-auto flex h-[calc(100dvh-4rem)] max-w-2xl flex-col px-4 pt-6 sm:px-6 sm:pt-10 lg:h-[calc(100dvh-5rem)]">
      <header className="shrink-0">
        <p className={eyebrowCls}>{agencyMode ? t('eyebrowAgency') : t('eyebrowCouple')}</p>
        <h1 className="mt-3 font-serif text-4xl font-medium sm:text-5xl">
          {t('title')} <span className="text-gold">✦</span>
        </h1>
        <p className="mt-2 text-sm text-charcoal/75">{t('subtitle')}</p>
      </header>

      <div ref={scrollRef} className="mt-6 flex-1 space-y-4 overflow-y-auto border-y border-linen py-6" aria-live="polite">
        {messages.map((m) => {
          const text = m.parts.map((p) => (p.type === 'text' ? p.text : '')).join('')
          if (!text.trim()) return null
          const isUser = m.role === 'user'
          return (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, ease: EASE_OUT }}
              className={isUser ? 'flex justify-end' : ''}
            >
              {isUser ? (
                <p className="max-w-[85%] bg-sage px-3.5 py-2.5 text-[15px] whitespace-pre-wrap text-ivory">{text}</p>
              ) : (
                <div className="max-w-[92%] space-y-2 text-[15px] leading-relaxed">
                  <RichText text={text} />
                </div>
              )}
            </motion.div>
          )
        })}

        <AnimatePresence>
          {(status === 'submitted' || result?.state === 'running') && (
            <motion.p key="typing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex items-center gap-2 text-sm text-charcoal/75 italic">
              <span className="flex gap-1" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="size-1.5 rounded-full bg-gold"
                    animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
                  />
                ))}
              </span>
              {result?.state === 'running' ? t('creating') : t('thinking')}
            </motion.p>
          )}
        </AnimatePresence>

        {done && (
          <p role="status" className="border-l-2 border-sage bg-sage-soft px-3 py-2 text-sm text-sage-dark">
            ✓ {t('created')}
          </p>
        )}
        {(error || result?.state === 'failed') && !busy && (
          <div role="alert" className="flex items-center justify-between gap-3 border-l-2 border-red-700/60 bg-red-50/60 px-3 py-2 text-sm text-red-900">
            <span>{error ? t('error') : t('failed')}</span>
            {error && (
              <button type="button" onClick={() => regenerate()} className="shrink-0 font-medium underline">
                {t('retry')}
              </button>
            )}
          </div>
        )}
      </div>

      {!done && (
        <div className="shrink-0 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {messages.length > 1 && !busy && (
            <div className="mb-2 flex flex-wrap gap-2">
              {(awaitingConfirm ? [t('confirm')] : [t('skip'), t('notSure')]).map((reply) => (
                <button
                  key={reply}
                  type="button"
                  onClick={() => send(reply)}
                  className="min-h-9 border border-linen bg-white px-3 text-sm transition hover:border-gold/60 hover:bg-ivory"
                >
                  {reply}
                </button>
              ))}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              send(input)
            }}
            className="flex items-end gap-2 border border-linen bg-white p-2 focus-within:border-sage"
          >
            <label htmlFor="onboarding-input" className="sr-only">
              {t('messageLabel')}
            </label>
            <textarea
              id="onboarding-input"
              ref={inputRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.nativeEvent.isComposing) return
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault()
                  send(input)
                }
              }}
              placeholder={t('placeholder')}
              className="max-h-32 min-h-[2.25rem] flex-1 resize-none bg-transparent px-2 py-1.5 text-base focus:outline-none"
            />
            {busy ? (
              <button type="button" onClick={stop} className="min-h-10 shrink-0 bg-charcoal px-3 py-2 text-[11px] tracking-[0.15em] text-ivory uppercase">
                {t('stop')}
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="min-h-10 shrink-0 bg-sage px-3 py-2 text-[11px] tracking-[0.15em] text-ivory uppercase transition hover:bg-sage-dark active:scale-95 disabled:opacity-40"
              >
                {t('send')}
              </button>
            )}
          </form>
          <p className="mt-3 text-center text-xs text-charcoal/70">
            {t('preferForm')}{' '}
            <Link href={newClient ? '/onboarding/form?newClient=true' : '/onboarding/form'} className="text-sage underline hover:text-gold">
              {t('useForm')}
            </Link>
          </p>
        </div>
      )}
    </div>
  )
}
