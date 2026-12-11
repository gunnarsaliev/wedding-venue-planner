'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useTranslations } from 'next-intl'
import { useCallback, useEffect, useState } from 'react'

import { listChatsAction } from '@/components/ai/chatActions'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { btnPrimary } from '@/components/ui/styles'
import { Link, usePathname } from '@/i18n/navigation'
import type { ChatSummary } from '@/lib/chat/service'
import { CHAT_PATH, EVE_CHATS_EVENT, EVE_NEW_CHAT_EVENT, isChatPath } from '@/lib/eve'
import { RECENT_CHATS, SIDEBAR_COOKIE } from '@/lib/sidebar'

import { ChatHistoryModal } from './ChatHistoryModal'
import { Sidebar, type SidebarData } from './Sidebar'

export type AppShellData = SidebarData & { recents: ChatSummary[]; sidebarOpen: boolean }

/**
 * Page frame. Workspace pages (/dashboard…) get the sidebar; public pages keep the
 * site header and footer, signed in or not.
 */
export function AppShell({ data, header, footer, children }: { data: AppShellData | null; header: React.ReactNode; footer: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname()
  const inApp = pathname === '/dashboard' || pathname.startsWith('/dashboard/')
  const [open, setOpen] = useState(data?.sidebarOpen ?? true)
  const onChat = isChatPath(pathname)

  const toggle = () => {
    document.cookie = `${SIDEBAR_COOKIE}=${open ? '0' : '1'}; path=/; max-age=31536000; samesite=lax`
    setOpen(!open)
  }

  const withSidebar = Boolean(data && inApp)
  return (
    <>
      {data && withSidebar ? <SidebarFrame data={data} open={open} onToggle={toggle} /> : null}
      <div
        className={`transition-[padding] duration-300 ${withSidebar ? (open ? 'lg:pl-64' : 'lg:pl-14') : ''} ${withSidebar && onChat ? '' : 'lg:pr-[var(--eve-offset,0px)]'}`}
      >
        {withSidebar ? null : header}
        <main>{children}</main>
        {withSidebar && onChat ? null : footer}
      </div>
    </>
  )
}

function SidebarFrame({ data, open, onToggle }: { data: AppShellData; open: boolean; onToggle: () => void }) {
  const t = useTranslations('Sidebar')
  const tChat = useTranslations('Layout')
  const pathname = usePathname()
  const [drawer, setDrawer] = useState(false)
  const [history, setHistory] = useState(false)
  const [upgrade, setUpgrade] = useState(false)
  const activeChatId = pathname.startsWith(`${CHAT_PATH}/`) ? pathname.slice(CHAT_PATH.length + 1) : null

  // Recents come with the page and are reloaded when a chat changes; a new page load wins over both
  const [loaded, setLoaded] = useState({ from: data.recents, list: data.recents })
  if (loaded.from !== data.recents) setLoaded({ from: data.recents, list: data.recents })
  const { activeWeddingId } = data
  const reload = useCallback(async () => {
    if (!activeWeddingId) return
    const list = await listChatsAction({ weddingId: activeWeddingId, limit: RECENT_CHATS }).catch(() => null)
    if (list) setLoaded((cur) => ({ ...cur, list }))
  }, [activeWeddingId])
  useEffect(() => {
    window.addEventListener(EVE_CHATS_EVENT, reload)
    return () => window.removeEventListener(EVE_CHATS_EVENT, reload)
  }, [reload])

  useEffect(() => {
    if (!drawer) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setDrawer(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [drawer])

  const closeDrawer = () => setDrawer(false)
  const shared = {
    data,
    recents: loaded.list,
    activeChatId,
    onNavigate: closeDrawer,
    onSearch: () => {
      closeDrawer()
      setHistory(true)
    },
    onUpgrade: () => {
      closeDrawer()
      setUpgrade(true)
    },
  }

  return (
    <>
      {/* Desktop */}
      <aside className={`fixed inset-y-0 left-0 z-40 hidden border-r border-linen bg-paper transition-[width] duration-300 lg:block ${open ? 'w-64' : 'w-14'}`}>
        <Sidebar {...shared} collapsed={!open} onToggle={onToggle} />
      </aside>

      {/* Phones and tablets: slim bar, sidebar slides in */}
      <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between border-b border-linen bg-ivory/90 px-2 pt-[env(safe-area-inset-top)] backdrop-blur-md lg:hidden">
        <button type="button" onClick={() => setDrawer(true)} aria-expanded={drawer} aria-label={t('open')} className="flex size-11 items-center justify-center text-xl">
          <Icon name="menu" />
        </button>
        <Link href="/dashboard" aria-label={tChat('dashboard')} className="text-lg font-medium tracking-wide">
          Vows <span className="text-gold">&amp;</span> Venues
        </Link>
        <Link href={CHAT_PATH} onClick={() => window.dispatchEvent(new Event(EVE_NEW_CHAT_EVENT))} aria-label={t('newChat')} className="flex size-11 items-center justify-center text-xl">
          <Icon name="notePencil" />
        </Link>
      </header>
      <AnimatePresence>
        {drawer && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <motion.div className="absolute inset-0 bg-charcoal/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={closeDrawer} aria-hidden="true" />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label={t('label')}
              className="absolute inset-y-0 left-0 w-[min(19rem,86vw)] bg-paper shadow-2xl"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'tween', duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <Sidebar {...shared} onToggle={closeDrawer} />
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ChatHistoryModal open={history} onClose={() => setHistory(false)} onNavigate={closeDrawer} weddings={data.weddings} activeWeddingId={activeWeddingId} activeChatId={activeChatId} />
      <Modal open={upgrade} onClose={() => setUpgrade(false)} title={t('upgradeTitle')}>
        <p className="text-[15px] leading-relaxed text-charcoal/85">{t('upgradeText')}</p>
        <Link href="/contact" onClick={() => setUpgrade(false)} className={`${btnPrimary} mt-6`}>
          {t('upgradeContact')}
        </Link>
      </Modal>
    </>
  )
}
