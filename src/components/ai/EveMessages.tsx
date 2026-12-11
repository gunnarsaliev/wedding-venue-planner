'use client'

import { getToolName, isToolUIPart, type UIMessage } from 'ai'
import { AnimatePresence, motion } from 'motion/react'
import { useTranslations } from 'next-intl'

import { EASE_OUT } from '@/components/motion'

import { RichText } from './RichText'
import type { EveChatState } from './useEveChat'

/** Tools with a progress label in the `Eve.tools` messages. */
const TOOL_NAMES = new Set([
  'getWeddingOverview',
  'listGuests',
  'addGuests',
  'updateGuest',
  'listTasks',
  'addTask',
  'updateTask',
  'listBudget',
  'logFunding',
  'logExpense',
  'compareVenues',
  'getTimeline',
  'addTimelineItem',
  'getSeating',
  'seatGuests',
  'autoArrangeSeating',
  'addSeatingRule',
  'getGiftList',
  'addGifts',
  'updateGift',
])

/** The conversation, with progress and error lines at the end. Saved messages appear without animation. */
export function EveMessages({ chat, waiting = false, savedCount = 0 }: { chat: Pick<EveChatState, 'messages' | 'status' | 'error'>; waiting?: boolean; savedCount?: number }) {
  const t = useTranslations('Eve')
  const { messages, status, error } = chat
  return (
    <>
      {messages.map((m, i) => (
        <motion.div key={m.id} initial={i < savedCount ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE_OUT }}>
          <Message message={m} />
        </motion.div>
      ))}

      <AnimatePresence>
        {(status === 'submitted' || waiting) && (
          <motion.p
            key="thinking"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="flex items-center gap-2 text-sm text-charcoal/75 italic"
          >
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
            {t('thinking')}
          </motion.p>
        )}
      </AnimatePresence>
      {error && (
        <p role="alert" className="border-l-2 border-red-700/60 bg-red-50/60 px-3 py-2 text-sm text-red-900">
          {t('error')}
        </p>
      )}
    </>
  )
}

function Message({ message }: { message: UIMessage }) {
  const t = useTranslations('Eve')
  const isUser = message.role === 'user'
  return (
    <div className={isUser ? 'flex justify-end' : ''}>
      <div className={isUser ? 'max-w-[85%] rounded-2xl rounded-br-md bg-sage px-3.5 py-2.5 text-[15px] text-ivory sm:text-sm' : 'w-full space-y-2 text-[15px] leading-relaxed sm:text-sm'}>
        {message.parts.map((part, i) => {
          if (part.type === 'text') {
            return isUser ? <p key={i} className="whitespace-pre-wrap">{part.text}</p> : <RichText key={i} text={part.text} />
          }
          if (isToolUIPart(part)) {
            const name = getToolName(part)
            const [running, done] = TOOL_NAMES.has(name)
              ? [t(`tools.${name}.running` as 'tools.addGuests.running'), t(`tools.${name}.done` as 'tools.addGuests.done')]
              : [t('working'), t('done')]
            const finished = part.state === 'output-available'
            const failed = part.state === 'output-error'
            return (
              <p key={i} className="flex items-center gap-2 text-[11px] tracking-[0.1em] text-charcoal/70 uppercase">
                <span className={`size-1.5 rounded-full ${failed ? 'bg-red-700' : finished ? 'bg-sage' : 'animate-pulse bg-gold'}`} />
                {failed ? t('stepFailed') : finished ? done : running}
              </p>
            )
          }
          return null
        })}
      </div>
    </div>
  )
}
