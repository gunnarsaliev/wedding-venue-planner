'use client'

import { useRouter } from 'next/navigation'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useState, useTransition } from 'react'

import { deleteChatAction, listChatsAction, openChatAction } from '@/components/ai/chatActions'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { getPathname, Link } from '@/i18n/navigation'
import type { ChatSummary } from '@/lib/chat/service'
import { CHAT_PATH, EVE_CHATS_EVENT, EVE_NEW_CHAT_EVENT } from '@/lib/eve'

type Props = {
  open: boolean
  onClose: () => void
  onNavigate: () => void
  weddings: { id: number; title: string }[]
  activeWeddingId: number | null
  activeChatId: string | null
}

/** Every saved chat, across all weddings, with search and delete. */
export function ChatHistoryModal(props: Props) {
  const t = useTranslations('Sidebar.history')
  return (
    <Modal open={props.open} onClose={props.onClose} title={t('title')} description={t('intro')} size="lg">
      <ChatHistory {...props} />
    </Modal>
  )
}

function ChatHistory({ onClose, onNavigate, weddings, activeWeddingId, activeChatId }: Props) {
  const t = useTranslations('Sidebar.history')
  const locale = useLocale() as Locale
  const router = useRouter()
  const [chats, setChats] = useState<ChatSummary[] | 'loading' | 'failed'>('loading')
  const [query, setQuery] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)
  const [deleteFailed, setDeleteFailed] = useState(false)
  const [pending, startTransition] = useTransition()

  useEffect(() => {
    let cancelled = false
    listChatsAction()
      .catch(() => null)
      .then((list) => !cancelled && setChats(list ?? 'failed'))
    return () => {
      cancelled = true
    }
  }, [])

  const q = query.trim().toLowerCase()
  const visible = Array.isArray(chats) ? chats.filter((c) => c.title.toLowerCase().includes(q)) : []
  const weddingTitle = (id: number) => weddings.find((w) => w.id === id)?.title
  const date = new Intl.DateTimeFormat(INTL_LOCALE[locale], { day: 'numeric', month: 'short', year: 'numeric' })

  const close = () => {
    onClose()
    onNavigate()
  }

  const remove = (id: string) =>
    startTransition(async () => {
      const { ok } = await deleteChatAction(id).catch(() => ({ ok: false }))
      setDeleteFailed(!ok)
      setConfirming(null)
      if (!ok) return
      setChats((list) => (Array.isArray(list) ? list.filter((c) => c.id !== id) : list))
      window.dispatchEvent(new Event(EVE_CHATS_EVENT))
      if (id === activeChatId) {
        window.dispatchEvent(new Event(EVE_NEW_CHAT_EVENT))
        router.push(getPathname({ href: CHAT_PATH, locale }))
      }
    })

  return (
    <div className="min-h-64">
      <label className="relative block">
        <span className="sr-only">{t('search')}</span>
        <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-charcoal/55" />
        <input
          type="search"
          data-autofocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('search')}
          className="min-h-11 w-full rounded-xl border border-linen bg-white py-2 pr-3 pl-10 text-[15px] focus:border-sage focus:outline-none"
        />
      </label>
      {deleteFailed && (
        <p role="alert" className="mt-3 text-sm text-red-900">
          {t('deleteFailed')}
        </p>
      )}
      {!Array.isArray(chats) || visible.length === 0 ? (
        <p role="status" className="py-12 text-center text-sm text-charcoal/75">
          {chats === 'loading' ? t('loading') : chats === 'failed' ? t('failed') : q ? t('noMatch', { query: query.trim() }) : t('empty')}
        </p>
      ) : (
        <ul className="mt-3 -mx-2">
          {visible.map((c) => (
            <li key={c.id} className={`group flex min-h-14 items-center gap-1 rounded-xl pr-1 ${c.id === activeChatId ? 'bg-linen/60' : 'hover:bg-linen/40'}`}>
              {confirming === c.id ? (
                <div className="flex w-full flex-wrap items-center justify-end gap-2 py-2 pl-3 text-sm">
                  <span className="min-w-0 flex-1 truncate">{c.title}</span>
                  <button type="button" autoFocus disabled={pending} onClick={() => remove(c.id)} className="min-h-9 rounded-full bg-red-800 px-4 text-ivory disabled:opacity-60">
                    {t('confirm')}
                  </button>
                  <button type="button" onClick={() => setConfirming(null)} className="min-h-9 rounded-full px-3 hover:bg-linen">
                    {t('cancel')}
                  </button>
                </div>
              ) : (
                <>
                  <Link
                    href={`${CHAT_PATH}/${c.id}`}
                    onClick={(e) => {
                      // Another wedding's chat: switch the workspace too (a new tab just opens the chat)
                      if (c.weddingId !== activeWeddingId && !e.metaKey && !e.ctrlKey && !e.shiftKey) {
                        e.preventDefault()
                        startTransition(() => openChatAction(c.id))
                      }
                      close()
                    }}
                    className="min-w-0 flex-1 px-3 py-2"
                  >
                    <span className="block truncate text-[15px]">{c.title}</span>
                    <span className="block truncate text-xs text-charcoal/65">{[weddingTitle(c.weddingId), date.format(new Date(c.lastMessageAt))].filter(Boolean).join(' · ')}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setConfirming(c.id)}
                    aria-label={t('delete', { title: c.title })}
                    className="flex size-10 shrink-0 items-center justify-center rounded-lg text-charcoal/55 transition hover:text-red-800 focus-visible:opacity-100 lg:opacity-0 lg:group-hover:opacity-100"
                  >
                    <Icon name="trash" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
