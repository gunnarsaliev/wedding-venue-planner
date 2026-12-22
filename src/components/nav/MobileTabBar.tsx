'use client'

import { motion } from 'motion/react'
import { useTranslations } from 'next-intl'

import { Link, usePathname } from '@/i18n/navigation'
import { EVE_OPEN_EVENT, isChatPath } from '@/lib/eve'

const TABS: { href: string; label: 'overview' | 'guests' | 'seating' | 'checklist'; icon: string; match: (p: string) => boolean }[] = [
  { href: '/dashboard', label: 'overview', icon: '◇', match: (p: string) => p === '/dashboard' },
  { href: '/dashboard/guests', label: 'guests', icon: '♡', match: (p: string) => p.startsWith('/dashboard/guests') },
  { href: '/dashboard/seating', label: 'seating', icon: '◯', match: (p: string) => p.startsWith('/dashboard/seating') },
  { href: '/dashboard/tasks', label: 'checklist', icon: '✓', match: (p: string) => p.startsWith('/dashboard/tasks') },
]

/** Thumb-reach navigation for phones; hidden from `lg` up where the header and Eve panel take over. */
export function MobileTabBar() {
  const t = useTranslations('TabBar')
  const pathname = usePathname() // without the /bg prefix
  if (isChatPath(pathname)) return null // the message box needs the space
  return (
    <nav
      aria-label={t('label')}
      className="fixed inset-x-0 bottom-0 z-40 border-t border-linen bg-paper/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {TABS.map((tab) => {
          const active = tab.match(pathname)
          return (
            <li key={tab.label}>
              <Link
                href={tab.href}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] tracking-[0.08em] uppercase transition-colors ${active ? 'text-sage-dark' : 'text-charcoal/75 active:text-sage'}`}
              >
                {active && <motion.span layoutId="tab-indicator" className="absolute inset-x-5 top-0 h-0.5 bg-gold" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                <span aria-hidden="true" className="text-lg leading-none">
                  {tab.icon}
                </span>
                {t(tab.label)}
              </Link>
            </li>
          )
        })}
        <li>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(EVE_OPEN_EVENT))}
            className="flex min-h-14 w-full flex-col items-center justify-center gap-0.5 text-[11px] tracking-[0.08em] text-sage-dark uppercase active:scale-95"
          >
            <span aria-hidden="true" className="text-lg leading-none text-gold">
              ✦
            </span>
            {t('askEve')}
          </button>
        </li>
      </ul>
    </nav>
  )
}
