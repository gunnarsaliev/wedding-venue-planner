'use client'

import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport, getToolName, isToolUIPart, lastAssistantMessageIsCompleteWithToolCalls, type UIMessage } from 'ai'
import { AnimatePresence, motion } from 'motion/react'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useMemo, useRef, useState, useTransition } from 'react'

import { RichText } from '@/components/ai/RichText'
import { EASE_OUT } from '@/components/motion'
import { Icon } from '@/components/ui/Icon'
import { eyebrowCls } from '@/components/ui/styles'
import { Link } from '@/i18n/navigation'

import { ASK_TOOL_NAMES, type AskOutput, type AskToolName } from '@/lib/onboarding/chatTools'

import { selectWeddingAction } from '../actions'
import { AskWidget } from './widgets'

type Props = {
  userName: string
  agencyMode: boolean
  newClient: boolean
  /** Title of the not-yet-onboarded wedding being finished, if any. */
  knownTitle: string | null
}

type CompleteResult = { ok: true; weddingId: number } | { ok: false; error: string }

const isAskTool = (name: string): boolean => (ASK_TOOL_NAMES as string[]).includes(name)

/** Eve's little sparkle badge, with a gentle twinkle. */
function EveAvatar() {
  return (
    <motion.span
      aria-hidden="true"
      initial={{ scale: 0.5, rotate: -30, opacity: 0 }}
      animate={{ scale: 1, rotate: 0, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 360, damping: 18 }}
      className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gold/15 text-gold"
    >
      <Icon name="sparkle" className="text-sm" />
    </motion.span>
  )
}

function EveBubble({ text }: { text: string }) {
  return (
    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE_OUT }} className="flex max-w-[92%] gap-3">
      <EveAvatar />
      <div className="min-w-0 space-y-2 pt-0.5 text-[15px] leading-relaxed">
        <RichText text={text} />
      </div>
    </motion.div>
  )
}

function UserBubble({ text }: { text: string }) {
  return (
    <motion.div
      layout
      initial={{ opacity: 0, x: 24, scale: 0.96 }}
      animate={{ opacity: 1, x: 0, scale: 1, transition: { type: 'spring', stiffness: 320, damping: 28 } }}
      exit={{ opacity: 0 }}
      className="flex justify-end"
    >
      <p className="max-w-[85%] bg-sage px-3.5 py-2.5 text-[15px] whitespace-pre-wrap text-ivory">{text}</p>
    </motion.div>
  )
}

/** The widget waiting for an answer, if any (always in the last assistant message). */
function pendingAsk(messages: UIMessage[]): { toolCallId: string; name: AskToolName } | null {
  const last = messages[messages.length - 1]
  if (last?.role !== 'assistant') return null
  for (const part of last.parts) {
    if (isToolUIPart(part) && isAskTool(getToolName(part)) && part.state === 'input-available') {
      return { toolCallId: part.toolCallId, name: getToolName(part) as AskToolName }
    }
  }
  return null
}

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
  const tw = useTranslations('OnboardingWidgets')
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

  // Set when the user answers a widget, so only those answers are auto-sent back to Eve
  const answeredAsk = useRef(false)
  const { messages, sendMessage, status, stop, error, regenerate, addToolOutput } = useChat({
    id: `onboarding-${newClient ? 'client' : 'own'}`,
    transport: new DefaultChatTransport({ api: '/api/onboarding/chat', body: { locale, newClient } }),
    messages: [{ id: 'greeting', role: 'assistant', parts: [{ type: 'text', text: greeting }] }] as UIMessage[],
    sendAutomaticallyWhen: ({ messages }) => {
      if (!answeredAsk.current || !lastAssistantMessageIsCompleteWithToolCalls({ messages })) return false
      answeredAsk.current = false
      return true
    },
  })

  const busy = status === 'submitted' || status === 'streaming'
  const result = useMemo(() => [...messages].reverse().map(completion).find(Boolean) ?? null, [messages])
  const pending = pendingAsk(messages)

  const answer = (target: { toolCallId: string; name: AskToolName }, output: AskOutput) => {
    answeredAsk.current = true
    void addToolOutput({ tool: target.name, toolCallId: target.toolCallId, output })
  }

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
    // Typing while a widget is open answers that widget in the user's own words
    if (pending) answer(pending, { display: trimmed, typed: trimmed })
    else sendMessage({ text: trimmed })
    setInput('')
  }

  const done = result?.state === 'done'

  return (
    <div className="mx-auto flex h-[calc(100dvh-4rem)] max-w-2xl flex-col px-4 pt-6 sm:px-6 sm:pt-10 lg:h-[calc(100dvh-5rem)]">
      <header className="shrink-0">
        <p className={eyebrowCls}>{agencyMode ? t('eyebrowAgency') : t('eyebrowCouple')}</p>
        <h1 className="mt-3 font-serif text-4xl font-medium sm:text-5xl">
          {t('title')}{' '}
          <motion.span
            className="inline-flex text-gold"
            animate={{ rotate: [0, 18, 0], scale: [1, 1.15, 1] }}
            transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 2.5, ease: 'easeInOut' }}
          >
            <Icon name="sparkle" className="text-[0.7em]" />
          </motion.span>
        </h1>
        <p className="mt-2 text-sm text-charcoal/75">{t('subtitle')}</p>
      </header>

      <div ref={scrollRef} className="mt-6 flex-1 space-y-4 overflow-y-auto border-y border-linen py-6" aria-live="polite">
        {messages.map((m) =>
          m.parts.map((part, i) => {
            const key = `${m.id}-${i}`
            if (part.type === 'text') {
              if (!part.text.trim()) return null
              return m.role === 'user' ? <UserBubble key={key} text={part.text} /> : <EveBubble key={key} text={part.text} />
            }
            if (!isToolUIPart(part) || !isAskTool(getToolName(part))) return null
            const name = getToolName(part) as AskToolName
            // One slot per question: the widget morphs into the user's answer
            return (
              <AnimatePresence key={part.toolCallId} mode="wait" initial={false}>
                {part.state === 'output-available' ? (
                  <UserBubble key="answer" text={(part.output as AskOutput).display} />
                ) : part.state === 'input-available' ? (
                  <div key="widget">
                    <AskWidget name={name} input={part.input} onAnswer={(output) => answer({ toolCallId: part.toolCallId, name }, output)} />
                    <p className="mt-1.5 text-xs text-charcoal/60 italic">{tw('orType')}</p>
                  </div>
                ) : null}
              </AnimatePresence>
            )
          }),
        )}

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
          <motion.p
            role="status"
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center gap-2 border-l-2 border-sage bg-sage-soft px-3 py-2 text-sm text-sage-dark"
          >
            <motion.span initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1] }} transition={{ duration: 0.5, ease: EASE_OUT }} className="flex">
              <Icon name="checkCircle" className="text-lg" />
            </motion.span>
            {t('created')}
          </motion.p>
        )}
        {(error || result?.state === 'failed') && !busy && (
          <div role="alert" className="flex items-center justify-between gap-3 border-l-2 border-red-700/60 bg-red-50/60 px-3 py-2 text-sm text-red-900">
            <span className="flex items-center gap-2">
              <Icon name="warning" className="text-base" />
              {error ? t('error') : t('failed')}
            </span>
            {error && (
              <button type="button" onClick={() => regenerate()} className="inline-flex shrink-0 items-center gap-1.5 font-medium underline">
                <Icon name="retry" />
                {t('retry')}
              </button>
            )}
          </div>
        )}
      </div>

      {!done && (
        <div className="shrink-0 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
          {messages.length > 1 && !busy && !pending && (
            <div className="mb-2 flex flex-wrap gap-2">
              {([
                [t('skip'), 'skip'],
                [t('notSure'), 'calendarX'],
              ] as const).map(([reply, icon]) => (
                <motion.button
                  key={reply}
                  type="button"
                  onClick={() => send(reply)}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileTap={{ scale: 0.95 }}
                  className="inline-flex min-h-9 items-center gap-1.5 border border-linen bg-white px-3 text-sm transition-colors hover:border-gold/60 hover:bg-ivory"
                >
                  <Icon name={icon} className="text-charcoal/60" />
                  {reply}
                </motion.button>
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
              <button type="button" onClick={stop} className="inline-flex min-h-10 shrink-0 items-center gap-1.5 bg-charcoal px-3 py-2 text-[11px] tracking-[0.15em] text-ivory uppercase">
                <Icon name="stop" className="text-sm" />
                {t('stop')}
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                className="group inline-flex min-h-10 shrink-0 items-center gap-1.5 bg-sage px-3 py-2 text-[11px] tracking-[0.15em] text-ivory uppercase transition hover:bg-sage-dark active:scale-95 disabled:opacity-40"
              >
                {t('send')}
                <Icon name="send" className="text-sm transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </button>
            )}
          </form>
          <p className="mt-3 text-center text-xs text-charcoal/70">
            {t('preferForm')}{' '}
            <Link href={newClient ? '/onboarding/form?newClient=true' : '/onboarding/form'} className="inline-flex items-center gap-1 text-sage underline hover:text-gold">
              <Icon name="listBullets" />
              {t('useForm')}
            </Link>
          </p>
        </div>
      )}
    </div>
  )
}
