'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import { EASE_OUT } from '@/components/motion'
import { Icon } from '@/components/ui/Icon'
import { Link } from '@/i18n/navigation'
import { CHAT_PATH, EVE_OPEN_COOKIE, EVE_OPEN_EVENT, EVE_WIDTH_CLOSED, EVE_WIDTH_OPEN, newChatId } from '@/lib/eve'

import { EveComposer } from './EveComposer'
import { EveMessages } from './EveMessages'
import { useEveChat } from './useEveChat'

const STARTERS = ['s1', 's2', 's3', 's4', 's5', 's6'] as const

const DESKTOP_OPEN = EVE_WIDTH_OPEN
const DESKTOP_CLOSED = EVE_WIDTH_CLOSED

export type EveAssistantDrawerProps = { userName: string; weddingId: number | null; weddingTitle: string | null; currency?: string; initialOpen: boolean }

/** Eve next to any page: a docked panel on desktop, a full-screen sheet on phones. */
export function EveAssistantDrawer(props: EveAssistantDrawerProps) {
  // Each conversation belongs to one wedding, so switching weddings starts a new one
  const [current, setCurrent] = useState(() => ({ weddingId: props.weddingId, chatId: newChatId() }))
  if (current.weddingId !== props.weddingId) setCurrent({ weddingId: props.weddingId, chatId: newChatId() })
  const [desktopOpen, setDesktopOpen] = useState(props.initialOpen)
  const [mobileOpen, setMobileOpen] = useState(false)
  return (
    <Drawer
      key={current.chatId}
      {...props}
      chatId={current.chatId}
      onNewChat={() => setCurrent({ weddingId: props.weddingId, chatId: newChatId() })}
      desktopOpen={desktopOpen}
      setDesktopOpen={setDesktopOpen}
      mobileOpen={mobileOpen}
      setMobileOpen={setMobileOpen}
    />
  )
}

function Drawer({
  userName,
  weddingId,
  weddingTitle,
  currency = 'EUR',
  chatId,
  onNewChat,
  desktopOpen,
  setDesktopOpen,
  mobileOpen,
  setMobileOpen,
}: Omit<EveAssistantDrawerProps, 'initialOpen'> & {
  chatId: string
  onNewChat: () => void
  desktopOpen: boolean
  setDesktopOpen: (open: boolean) => void
  mobileOpen: boolean
  setMobileOpen: (open: boolean) => void
}) {
  const router = useRouter()
  const t = useTranslations('Eve')
  const scrollRef = useRef<HTMLDivElement>(null)
  const { chat, inputRef } = useEveChat({ chatId, weddingId, currency, onMutated: () => router.refresh() })
  const { messages, status, busy } = chat

  // Remember the docked state and reserve page space for the panel on desktop
  useEffect(() => {
    document.cookie = `${EVE_OPEN_COOKIE}=${desktopOpen ? '1' : '0'}; path=/; max-age=31536000; samesite=lax`
    document.documentElement.style.setProperty('--eve-offset', desktopOpen ? DESKTOP_OPEN : DESKTOP_CLOSED)
    return () => {
      document.documentElement.style.removeProperty('--eve-offset')
    }
  }, [desktopOpen])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [messages, status])

  // Other parts of the app (e.g. the mobile tab bar) can open Eve
  useEffect(() => {
    const open = () => {
      if (window.matchMedia('(min-width: 1024px)').matches) setDesktopOpen(true)
      else setMobileOpen(true)
      setTimeout(() => inputRef.current?.focus(), 350)
    }
    window.addEventListener(EVE_OPEN_EVENT, open)
    return () => window.removeEventListener(EVE_OPEN_EVENT, open)
  }, [inputRef, setDesktopOpen, setMobileOpen])

  // Esc closes the mobile drawer
  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen, setMobileOpen])

  const panel = (
    <div className="flex h-full flex-col bg-paper">
      <div className="flex items-center justify-between border-b border-linen px-5 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <p className="font-serif text-2xl leading-none font-medium">
            {t('name')} <span className="text-gold">✦</span>
          </p>
          <p className="mt-1 truncate text-[11px] tracking-[0.12em] text-charcoal/70 uppercase">
            {weddingTitle ? t('planning', { title: weddingTitle }) : t('assistant')}
          </p>
        </div>
        <div className="-mr-2 flex shrink-0 items-center">
          {messages.length > 0 && (
            <>
              <button type="button" onClick={onNewChat} aria-label={t('newChat')} title={t('newChat')} className="flex size-10 items-center justify-center text-lg text-charcoal/70 transition hover:text-charcoal">
                <Icon name="notePencil" />
              </button>
              {!busy && (
                <Link href={`${CHAT_PATH}/${chatId}`} onClick={() => setMobileOpen(false)} aria-label={t('fullPage')} title={t('fullPage')} className="flex size-10 items-center justify-center text-lg text-charcoal/70 transition hover:text-charcoal">
                  <Icon name="expand" />
                </Link>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setDesktopOpen(false)
              setMobileOpen(false)
            }}
            aria-label={t('close')}
            className="flex size-11 items-center justify-center text-2xl leading-none text-charcoal/70 transition hover:rotate-90 hover:text-charcoal"
          >
            ×
          </button>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-5" aria-live="polite">
        {messages.length === 0 && (
          <div>
            <p className="font-serif text-lg leading-snug">
              {t('hello', { name: userName.split(' ')[0] })}
            </p>
            {weddingId ? (
              <ul className="mt-5 space-y-2">
                {STARTERS.map((key) => t(`starters.${key}`)).map((s, i) => (
                  <motion.li key={s} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0, transition: { delay: 0.05 * i, duration: 0.4, ease: EASE_OUT } }}>
                    <button
                      type="button"
                      onClick={() => chat.send(s)}
                      className="min-h-11 w-full rounded-xl border border-linen bg-white px-3 py-2.5 text-left text-sm transition hover:-translate-x-0.5 hover:border-gold/60 hover:bg-ivory"
                    >
                      {s}
                    </button>
                  </motion.li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-charcoal/75">{t('noWedding')}</p>
            )}
          </div>
        )}

        <EveMessages chat={chat} />
      </div>

      <div className="border-t border-linen p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <EveComposer chat={chat} inputRef={inputRef} disabled={!weddingId} onSend={chat.send} />
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop: docked right-hand panel / vertical tab */}
      <aside
        aria-label={t('region')}
        className="fixed inset-y-0 right-0 z-40 hidden border-l border-linen shadow-[-12px_0_32px_-24px_rgba(44,42,41,0.3)] transition-[width] duration-300 lg:block"
        style={{ width: desktopOpen ? DESKTOP_OPEN : DESKTOP_CLOSED }}
      >
        {/* Only one copy of the panel exists at a time (unique ids, one input ref) */}
        {desktopOpen && !mobileOpen ? (
          panel
        ) : (
          <button
            type="button"
            onClick={() => {
              setDesktopOpen(true)
              setTimeout(() => inputRef.current?.focus(), 320)
            }}
            className="flex h-full w-full flex-col items-center justify-center gap-3 bg-paper text-sage transition hover:bg-ivory hover:text-gold"
            aria-label={t('open')}
          >
            <span className="text-gold">✦</span>
            <span className="text-[11px] tracking-[0.3em] uppercase [writing-mode:vertical-rl]">{t('ask')}</span>
          </button>
        )}
      </aside>

      {/* Mobile: full-screen sheet, opened from the bottom tab bar */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div
              className="absolute inset-0 bg-charcoal/50 backdrop-blur-[2px]"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t('region')}
              className="absolute inset-x-0 bottom-0 h-[100dvh] overflow-hidden sm:inset-y-0 sm:right-0 sm:left-auto sm:w-full sm:max-w-md"
              initial={{ y: '100%' }}
              animate={{ y: 0, transition: { type: 'spring', stiffness: 320, damping: 34 } }}
              exit={{ y: '100%', transition: { duration: 0.25, ease: EASE_OUT } }}
            >
              {panel}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
