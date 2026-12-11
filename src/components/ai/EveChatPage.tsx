'use client'

import { motion } from 'motion/react'
import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import { EASE_OUT } from '@/components/motion'
import { Icon, type IconName } from '@/components/ui/Icon'
import { getPathname, Link } from '@/i18n/navigation'
import type { SavedChat } from '@/lib/chat/service'
import { CHAT_PATH, EVE_NEW_CHAT_EVENT, newChatId } from '@/lib/eve'

import { pendingReplyAction } from './chatActions'
import { EveComposer } from './EveComposer'
import { EveMessages } from './EveMessages'
import { useEveChat } from './useEveChat'

const SUGGESTIONS = [
  ['s5', 'listChecks'],
  ['s1', 'coins'],
  ['s4', 'buildings'],
  ['s6', 'pencil'],
] as const satisfies readonly (readonly [string, IconName])[]

type Props = { weddingId: number | null; weddingTitle: string | null; currency: string; chat: SavedChat | null }

/** Full-page chat with Eve: a new conversation, or a saved one. */
export function EveChatPage(props: Props) {
  const [draftId, setDraftId] = useState(newChatId)
  useEffect(() => {
    const startOver = () => setDraftId(newChatId())
    window.addEventListener(EVE_NEW_CHAT_EVENT, startOver)
    return () => window.removeEventListener(EVE_NEW_CHAT_EVENT, startOver)
  }, [])
  const id = props.chat?.id ?? draftId
  return <Conversation key={id} id={id} {...props} />
}

function Conversation({ id, weddingId, weddingTitle, currency, chat: saved }: Props & { id: string }) {
  const t = useTranslations('Eve')
  const locale = useLocale()
  const router = useRouter()
  const scrollRef = useRef<HTMLDivElement>(null)
  const changedData = useRef(false)
  const [savedCount, setSavedCount] = useState(saved?.messages.length ?? 0)
  const [waiting, setWaiting] = useState(saved?.pending ?? false)
  const { chat, inputRef } = useEveChat({ chatId: id, weddingId, currency, initialMessages: saved?.messages, onMutated: () => (changedData.current = true) })
  const { messages, setMessages, status } = chat
  const empty = messages.length === 0

  // Nothing on this page shows wedding data, so other pages are refreshed on the way out
  useEffect(
    () => () => {
      if (changedData.current) router.refresh()
    },
    [router],
  )

  useEffect(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) inputRef.current?.focus()
  }, [inputRef])

  const firstScroll = useRef(true)
  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: firstScroll.current ? 'instant' : 'smooth' })
    firstScroll.current = false
  }, [messages, status])

  // Opened while Eve was still answering: check until the saved reply arrives
  useEffect(() => {
    if (!waiting) return
    let tries = 0
    const timer = setInterval(async () => {
      const reply = await pendingReplyAction(id).catch(() => null)
      if (reply) {
        setSavedCount(reply.length)
        setMessages(reply)
      }
      if (reply || ++tries >= 20) setWaiting(false)
    }, 3000)
    return () => clearInterval(timer)
  }, [waiting, id, setMessages])

  const send = (text: string) => {
    if (!chat.send(text)) return
    setWaiting(false)
    // Give the new chat its own address without leaving the page
    if (!saved) window.history.replaceState(null, '', getPathname({ href: `${CHAT_PATH}/${id}`, locale }))
  }

  return (
    <div className="flex h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] flex-col lg:h-dvh">
      {/* The message box keeps its place in the tree, so typing isn't interrupted when the layout changes */}
      {empty ? (
        <div className="mx-auto mt-auto w-full max-w-3xl px-4 pb-7 text-center sm:px-6">
          <h1 className="text-2xl font-medium text-balance sm:text-3xl">{t('greeting')}</h1>
          {weddingTitle && <p className="mt-2 text-sm text-charcoal/70">{t('planning', { title: weddingTitle })}</p>}
        </div>
      ) : (
        <div ref={scrollRef} className="min-h-0 flex-1 overflow-y-auto" aria-live="polite">
          <div className="mx-auto max-w-3xl space-y-6 px-4 pt-6 pb-10 sm:px-6">
            <h1 className="text-center text-xs text-charcoal/65">{weddingTitle ? t('planning', { title: weddingTitle }) : t('assistant')}</h1>
            <EveMessages chat={chat} waiting={waiting} savedCount={savedCount} />
          </div>
        </div>
      )}
      <div className={`mx-auto w-full max-w-3xl px-4 sm:px-6 ${empty ? '' : 'pb-[max(1.25rem,env(safe-area-inset-bottom))]'}`}>
        <EveComposer chat={chat} inputRef={inputRef} disabled={!weddingId || waiting} onSend={send} large />
      </div>
      {empty && (
        <div className="mx-auto mb-auto w-full max-w-3xl px-4 pt-4 sm:px-6">
          {weddingId ? (
            <ul>
              {SUGGESTIONS.map(([key, icon], i) => (
                <motion.li key={key} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.05 * i, duration: 0.4, ease: EASE_OUT } }}>
                  <button type="button" onClick={() => send(t(`starters.${key}`))} className="flex min-h-12 w-full items-center gap-3.5 rounded-xl px-4 py-2.5 text-left text-[15px] text-charcoal/75 transition-colors hover:bg-linen/45 hover:text-charcoal">
                    <Icon name={icon} className="text-lg text-gold" />
                    {t(`starters.${key}`)}
                  </button>
                </motion.li>
              ))}
            </ul>
          ) : (
            <p className="text-center text-sm text-charcoal/75">
              {t('noWedding')}{' '}
              <Link href="/dashboard" className="text-sage underline hover:text-gold">
                {t('goToDashboard')}
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  )
}
