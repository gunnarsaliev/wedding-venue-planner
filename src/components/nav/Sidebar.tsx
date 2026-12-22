'use client'

import { AnimatePresence, motion } from 'motion/react'
import NextLink from 'next/link'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import { logoutAction, selectWeddingAction } from '@/app/(frontend)/[locale]/actions'
import { Icon, type IconName } from '@/components/ui/Icon'
import { Link, usePathname } from '@/i18n/navigation'
import type { ChatSummary } from '@/lib/chat/service'
import { CHAT_PATH, EVE_NEW_CHAT_EVENT } from '@/lib/eve'
import { RECENT_CHATS } from '@/lib/sidebar'
import type { User } from '@/payload-types'

import { LanguageSwitcher } from './LanguageSwitcher'

export type SidebarData = {
  user: { name: string; email: string; role: User['role'] }
  weddings: { id: number; title: string }[]
  activeWeddingId: number | null
}

type NavKey = 'dashboard' | 'guests' | 'seating' | 'gifts' | 'checklist' | 'team' | 'admin' | 'blog' | 'faq' | 'contact'
type NavItem = { href: string; key: NavKey; icon: IconName; /** Outside the localized site (Payload admin) */ external?: boolean }

const MAIN: NavItem[] = [
  { href: '/dashboard', key: 'dashboard', icon: 'squaresFour' },
  { href: '/dashboard/guests', key: 'guests', icon: 'users' },
  { href: '/dashboard/seating', key: 'seating', icon: 'chair' },
  { href: '/dashboard/gifts', key: 'gifts', icon: 'gift' },
  { href: '/dashboard/tasks', key: 'checklist', icon: 'listChecks' },
]
const MORE: NavItem[] = [
  { href: '/dashboard/team', key: 'team', icon: 'usersThree' },
  { href: '/admin', key: 'admin', icon: 'gear', external: true },
  { href: '/blog', key: 'blog', icon: 'newspaper' },
  { href: '/faq', key: 'faq', icon: 'question' },
  { href: '/contact', key: 'contact', icon: 'envelope' },
]
const WEDDINGS_SHOWN = 6

const row = 'flex min-h-9 w-full items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors max-lg:min-h-11'
const tone = (active: boolean) => (active ? 'bg-linen/70 text-charcoal' : 'text-charcoal/85 hover:bg-linen/45 hover:text-charcoal')
const iconBtn = 'flex size-9 shrink-0 items-center justify-center rounded-lg text-lg text-charcoal/70 transition-colors hover:bg-linen/60 hover:text-charcoal max-lg:size-11'
const heading = 'px-2.5 text-[13px] font-medium text-charcoal/65'
const quiet = 'px-2.5 py-1.5 text-sm text-charcoal/60'

const isActive = (item: NavItem, pathname: string) => !item.href.includes('#') && (item.href === '/dashboard' ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`))

/** The workspace sidebar; `collapsed` shows only icons (desktop). */
export function Sidebar({
  data,
  recents,
  activeChatId,
  collapsed = false,
  onToggle,
  onNavigate,
  onSearch,
  onUpgrade,
}: {
  data: SidebarData
  recents: ChatSummary[]
  activeChatId: string | null
  collapsed?: boolean
  /** Collapse / expand on desktop, close on phones. */
  onToggle: () => void
  onNavigate: () => void
  onSearch: () => void
  onUpgrade: () => void
}) {
  const t = useTranslations('Sidebar')
  const pathname = usePathname() // without the /bg prefix
  const more = MORE.filter((item) => item.key !== 'team' || data.user.role !== 'vendor')
  const [showMore, setShowMore] = useState(() => more.some((item) => isActive(item, pathname)))
  const [allWeddings, setAllWeddings] = useState(false)
  const isAgency = data.user.role === 'agency_planner' || data.user.role === 'super_admin'

  // The active wedding is always listed, even when the list is cut short
  const active = data.weddings.find((w) => w.id === data.activeWeddingId)
  const first = data.weddings.slice(0, WEDDINGS_SHOWN)
  const weddings = allWeddings ? data.weddings : active && !first.includes(active) ? [active, ...first.slice(0, -1)] : first

  const newChat = (
    <Link
      href={CHAT_PATH}
      onClick={() => {
        window.dispatchEvent(new Event(EVE_NEW_CHAT_EVENT))
        onNavigate()
      }}
      aria-current={pathname === CHAT_PATH ? 'page' : undefined}
      aria-label={collapsed ? t('newChat') : undefined}
      title={collapsed ? t('newChat') : undefined}
      className={`${row} ${collapsed ? 'justify-center px-0' : ''} ${tone(pathname === CHAT_PATH)}`}
    >
      <Icon name="notePencil" className="text-lg" />
      {!collapsed && t('newChat')}
    </Link>
  )

  const navLink = (item: NavItem) => {
    const props = {
      href: item.href,
      onClick: onNavigate,
      'aria-current': isActive(item, pathname) ? ('page' as const) : undefined,
      'aria-label': collapsed ? t(item.key) : undefined,
      title: collapsed ? t(item.key) : undefined,
      className: `${row} ${collapsed ? 'justify-center px-0' : ''} ${tone(isActive(item, pathname))}`,
    }
    const content = (
      <>
        <Icon name={item.icon} className="text-lg" />
        {!collapsed && t(item.key)}
      </>
    )
    return (
      <li key={item.key}>
        {item.external ? <NextLink {...props}>{content}</NextLink> : <Link {...props}>{content}</Link>}
      </li>
    )
  }

  if (collapsed) {
    return (
      <div className="flex h-full flex-col items-stretch gap-1 px-2 py-3">
        <button type="button" onClick={onToggle} aria-expanded={false} aria-label={t('open')} title={t('open')} className={`${iconBtn} mx-auto mb-2`}>
          <Icon name="sidebar" />
        </button>
        <nav aria-label={t('label')} className="min-h-0 flex-1 overflow-y-auto">
          {newChat}
          <button type="button" onClick={onSearch} aria-label={t('search')} title={t('search')} className={`${row} justify-center px-0 ${tone(false)}`}>
            <Icon name="search" className="text-lg" />
          </button>
          <ul>{[...MAIN, ...more].map(navLink)}</ul>
        </nav>
        <UserMenu user={data.user} collapsed onNavigate={onNavigate} onUpgrade={onUpgrade} />
      </div>
    )
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-0.5 px-2 pt-[max(0.625rem,env(safe-area-inset-top))] pb-2">
        <Link href="/dashboard" onClick={onNavigate} className="min-w-0 flex-1 truncate px-2.5 text-lg font-medium tracking-wide transition-opacity hover:opacity-80">
          Vows <span className="text-gold">&amp;</span> Venues
        </Link>
        <button type="button" onClick={onSearch} aria-label={t('search')} title={t('search')} className={iconBtn}>
          <Icon name="search" />
        </button>
        <button type="button" onClick={onToggle} aria-expanded aria-label={t('close')} title={t('close')} className={iconBtn}>
          <Icon name="sidebar" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-6">
        <nav aria-label={t('label')} className="pt-2">
          {newChat}
          <ul>
            {MAIN.map(navLink)}
            <li>
              <button type="button" aria-expanded={showMore} onClick={() => setShowMore((v) => !v)} className={`${row} ${tone(false)}`}>
                <Icon name="dots" className="text-lg" />
                <span className="flex-1">{t('more')}</span>
                <Icon name="caretDown" className={`text-xs text-charcoal/55 transition-transform ${showMore ? 'rotate-180' : ''}`} />
              </button>
              <AnimatePresence initial={false}>
                {showMore && (
                  <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="overflow-hidden pl-3">
                    {more.map(navLink)}
                  </motion.ul>
                )}
              </AnimatePresence>
            </li>
          </ul>
        </nav>

        <section aria-labelledby="sidebar-recents" className="mt-6">
          <h2 id="sidebar-recents" className={heading}>
            {t('recents')}
          </h2>
          {recents.length === 0 ? (
            <p className={`${quiet} mt-1`}>{t('noChats')}</p>
          ) : (
            <ul className="mt-1">
              {recents.slice(0, RECENT_CHATS).map((c) => (
                <li key={c.id}>
                  <Link href={`${CHAT_PATH}/${c.id}`} onClick={onNavigate} title={c.title} aria-current={c.id === activeChatId ? 'page' : undefined} className={`${row} ${tone(c.id === activeChatId)}`}>
                    <span className="truncate">{c.title}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {/* With several weddings, chats about the others are only in the full list */}
          {(recents.length > 0 || data.weddings.length > 1) && (
            <button type="button" onClick={onSearch} className={`${row} text-charcoal/60 hover:text-charcoal`}>
              {t('showMore')}
            </button>
          )}
        </section>

        <section aria-labelledby="sidebar-weddings" className="mt-6">
          <div className="flex items-center justify-between">
            <h2 id="sidebar-weddings" className={heading}>
              {t('weddings')}
            </h2>
            {isAgency && (
              <Link href="/onboarding?newClient=true" onClick={onNavigate} aria-label={t('newWedding')} title={t('newWedding')} className={`${iconBtn} -my-1.5 text-base`}>
                <Icon name="plus" />
              </Link>
            )}
          </div>
          {weddings.length === 0 ? (
            <p className={`${quiet} mt-1`}>{t('noWeddings')}</p>
          ) : (
            <ul className="mt-1">
              {weddings.map((w) => (
                <li key={w.id}>
                  <form action={selectWeddingAction} onSubmit={onNavigate}>
                    <input type="hidden" name="weddingId" value={w.id} />
                    <input type="hidden" name="returnTo" value={pathname} />
                    <button type="submit" title={w.title} aria-current={w.id === data.activeWeddingId ? 'true' : undefined} className={`${row} ${tone(false)} ${w.id === data.activeWeddingId ? 'font-medium' : ''}`}>
                      <Icon name="heart" className={w.id === data.activeWeddingId ? 'text-gold' : 'text-charcoal/25'} />
                      <span className="truncate">{w.title}</span>
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}
          {data.weddings.length > WEDDINGS_SHOWN && (
            <button type="button" aria-expanded={allWeddings} onClick={() => setAllWeddings((v) => !v)} className={`${row} text-charcoal/60 hover:text-charcoal`}>
              {t(allWeddings ? 'showLess' : 'showMore')}
            </button>
          )}
        </section>
      </div>

      <div className="border-t border-linen/70 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        <UserMenu user={data.user} onNavigate={onNavigate} onUpgrade={onUpgrade} />
      </div>
    </div>
  )
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .join('')
    .toUpperCase() || '?'

/** Avatar with the account menu, and the Upgrade button beside it. */
function UserMenu({ user, collapsed = false, onNavigate, onUpgrade }: { user: SidebarData['user']; collapsed?: boolean; onNavigate: () => void; onUpgrade: () => void }) {
  const t = useTranslations('Sidebar')
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
      buttonRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open])

  return (
    <div ref={ref} className="relative flex items-center gap-1">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-full left-0 z-10 mb-2 w-60 rounded-2xl border border-linen bg-white p-1.5 shadow-[0_18px_50px_-20px_rgb(35_33_32/0.45)]"
          >
            <p className="truncate px-2.5 pt-1.5 text-sm font-medium">{user.name}</p>
            <p className="truncate border-b border-linen px-2.5 pb-2.5 text-xs text-charcoal/65">{user.email}</p>
            <div className="flex items-center gap-2.5 px-2.5 py-0.5 text-sm">
              <Icon name="globe" className="text-lg text-charcoal/70" />
              <LanguageSwitcher />
            </div>
            {collapsed && (
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  onUpgrade()
                }}
                className={`${row} ${tone(false)}`}
              >
                <Icon name="sparkle" className="text-lg text-gold" />
                {t('upgrade')}
              </button>
            )}
            <Link href="/contact" onClick={onNavigate} className={`${row} ${tone(false)}`}>
              <Icon name="question" className="text-lg" />
              {t('contact')}
            </Link>
            <form action={logoutAction}>
              <button type="submit" className={`${row} ${tone(false)}`}>
                <Icon name="signOut" className="text-lg" />
                {t('signOut')}
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-label={collapsed ? t('account') : undefined}
        title={collapsed ? t('account') : undefined}
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-lg p-1.5 text-left transition-colors hover:bg-linen/45 ${collapsed ? 'justify-center' : ''}`}
      >
        <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-gold text-[10px] font-medium text-ivory">
          {initialsOf(user.name)}
        </span>
        {!collapsed && (
          <span className="min-w-0">
            <span className="block truncate text-sm leading-tight">{user.name}</span>
            <span className="block truncate text-xs text-charcoal/65">{t(`roles.${user.role}`)}</span>
          </span>
        )}
      </button>
      {!collapsed && (
        <button type="button" onClick={onUpgrade} className="min-h-8 shrink-0 rounded-full border border-linen bg-white px-3 text-xs font-medium transition-colors hover:border-gold/60 max-lg:min-h-10">
          {t('upgrade')}
        </button>
      )}
    </div>
  )
}
