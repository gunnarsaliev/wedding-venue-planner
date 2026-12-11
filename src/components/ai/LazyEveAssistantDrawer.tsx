'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState, type ComponentType } from 'react'

import { usePathname } from '@/i18n/navigation'
import { EVE_OPEN_EVENT, isChatPath } from '@/lib/eve'

import type { EveAssistantDrawerProps } from './EveAssistantDrawer'

type Drawer = ComponentType<EveAssistantDrawerProps>

/**
 * Eve pulls in the AI SDK chat client and is not needed to paint the page, so
 * its code is downloaded once the browser is idle (or right away when someone
 * asks for Eve). An open request made while it loads is replayed once it is
 * mounted, so tapping "Eve" early is never lost.
 */
export function LazyEveAssistantDrawer(props: EveAssistantDrawerProps) {
  const t = useTranslations('Eve')
  const pathname = usePathname()
  const [Drawer, setDrawer] = useState<Drawer | null>(null)
  const pendingOpen = useRef(false)
  const loaded = useRef(false)

  useEffect(() => {
    let cancelled = false
    const load = () =>
      import('./EveAssistantDrawer').then((m) => {
        if (cancelled) return
        loaded.current = true
        setDrawer(() => m.EveAssistantDrawer)
      })

    const onOpen = () => {
      if (loaded.current) return // Eve handles it herself now
      pendingOpen.current = true
      void load()
    }
    window.addEventListener(EVE_OPEN_EVENT, onOpen)

    const idle = window.requestIdleCallback
      ? window.requestIdleCallback(() => void load(), { timeout: 2500 })
      : window.setTimeout(() => void load(), 1200)

    return () => {
      cancelled = true
      window.removeEventListener(EVE_OPEN_EVENT, onOpen)
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle)
      else window.clearTimeout(idle)
    }
  }, [])

  // Child effects run first, so Eve is listening by the time this replays
  useEffect(() => {
    if (Drawer && pendingOpen.current) {
      pendingOpen.current = false
      window.dispatchEvent(new Event(EVE_OPEN_EVENT))
    }
  }, [Drawer])

  // The chat page is Eve already
  if (isChatPath(pathname)) return null
  if (Drawer) return <Drawer {...props} />

  // Placeholder for the docked desktop panel, sized by the server-set --eve-offset (no layout shift)
  return (
    <aside
      aria-label={t('regionLoading')}
      className="fixed inset-y-0 right-0 z-40 hidden w-[var(--eve-offset)] border-l border-linen bg-paper shadow-[-12px_0_32px_-24px_rgba(44,42,41,0.3)] lg:block"
    >
      <button
        type="button"
        onClick={() => window.dispatchEvent(new Event(EVE_OPEN_EVENT))}
        className="flex h-full w-full flex-col items-center justify-center gap-3 text-sage"
        aria-label={t('open')}
      >
        <span className="animate-pulse text-gold motion-reduce:animate-none">✦</span>
        {!props.initialOpen && <span className="text-[11px] tracking-[0.3em] uppercase [writing-mode:vertical-rl]">{t('ask')}</span>}
      </button>
    </aside>
  )
}
