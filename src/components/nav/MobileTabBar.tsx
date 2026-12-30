'use client'

import { motion } from 'motion/react'
import { useTranslations } from 'next-intl'

import { Icon, type IconName } from '@/components/ui/Icon'
import { Link, usePathname } from '@/i18n/navigation'
import { EVE_OPEN_EVENT, isChatPath } from '@/lib/eve'

type Tab = { href: string; label: 'overview' | 'guests' | 'vendors' | 'budget' | 'checklist'; icon: IconName; activeIcon: IconName }

const HOME: Tab = { href: '/dashboard', label: 'overview', icon: 'house', activeIcon: 'houseFill' }
const TABS: Tab[] = [
  HOME,
  { href: '/dashboard/guests', label: 'guests', icon: 'users', activeIcon: 'usersFill' },
  { href: '/dashboard/vendors', label: 'vendors', icon: 'briefcase', activeIcon: 'briefcaseFill' },
  { href: '/dashboard/finance', label: 'budget', icon: 'wallet', activeIcon: 'walletFill' },
]
/** Vendor accounts can't see guests or money. */
const VENDOR_TABS: Tab[] = [HOME, { href: '/dashboard/tasks', label: 'checklist', icon: 'listChecks', activeIcon: 'listChecks' }]

const item = 'relative flex size-12 items-center justify-center rounded-full text-2xl'

/** Floating, thumb-reach navigation for phones; hidden from `lg` up where the sidebar takes over. */
export function MobileTabBar({ isVendor = false }: { isVendor?: boolean }) {
  const t = useTranslations('TabBar')
  const pathname = usePathname() // without the /bg prefix
  if (isChatPath(pathname)) return null // the message box needs the space
  return (
    <nav aria-label={t('label')} className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:hidden">
      <ul className="pointer-events-auto flex items-center gap-2 rounded-full border border-white bg-sage-soft/90 p-1.5 shadow-[0_12px_32px_-12px_rgb(23_19_20/0.35)] backdrop-blur-md">
        {(isVendor ? VENDOR_TABS : TABS).map((tab) => {
          const active = tab.href === '/dashboard' ? pathname === tab.href : pathname.startsWith(tab.href)
          return (
            <li key={tab.href}>
              <Link href={tab.href} aria-current={active ? 'page' : undefined} aria-label={t(tab.label)} className={`${item} ${active ? 'text-charcoal' : 'text-charcoal/55'}`}>
                {active && <motion.span layoutId="tab-indicator" className="absolute inset-0 rounded-full bg-white shadow-sm" transition={{ type: 'spring', stiffness: 500, damping: 40 }} />}
                <Icon name={active ? tab.activeIcon : tab.icon} className="relative" />
              </Link>
            </li>
          )
        })}
        <li>
          <button type="button" onClick={() => window.dispatchEvent(new Event(EVE_OPEN_EVENT))} aria-label={t('askEve')} className={`${item} text-gold active:scale-95`}>
            <Icon name="sparkle" />
          </button>
        </li>
      </ul>
    </nav>
  )
}
