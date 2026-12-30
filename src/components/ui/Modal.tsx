'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useTranslations } from 'next-intl'
import React, { useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'

import { EASE_OUT } from '@/components/motion'

const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Accessible animated modal: portal to <body>, Esc / backdrop to close,
 * focus moves in on open (and is trapped) and returns to the opener on close.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  size = 'md',
  bare = false,
  fullScreenOnPhones = false,
  children,
}: {
  open: boolean
  onClose: () => void
  title: React.ReactNode
  description?: React.ReactNode
  size?: 'md' | 'lg' | 'xl'
  /** The children bring their own header, close button and scrolling; the title is kept for screen readers. */
  bare?: boolean
  /** Fill the whole screen below `sm` instead of showing a bottom sheet. */
  fullScreenOnPhones?: boolean
  children: React.ReactNode
}) {
  const t = useTranslations('Common')
  const panelRef = useRef<HTMLDivElement>(null)
  const titleId = useId()
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })

  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    const { overflow } = document.body.style
    document.body.style.overflow = 'hidden'

    const focusFirst = requestAnimationFrame(() => {
      const panel = panelRef.current
      const target = panel?.querySelector<HTMLElement>('[autofocus], [data-autofocus]') ?? panel?.querySelector<HTMLElement>(FOCUSABLE)
      ;(target ?? panel)?.focus()
    })

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
      } else if (e.key === 'Tab' && panelRef.current) {
        const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null)
        if (items.length === 0) return
        const first = items[0]
        const last = items[items.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      cancelAnimationFrame(focusFirst)
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      opener?.focus?.()
    }
  }, [open])

  if (typeof document === 'undefined') return null

  const width = size === 'xl' ? 'max-w-4xl' : size === 'lg' ? 'max-w-2xl' : 'max-w-xl'

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-charcoal/55 backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
            className={`relative flex w-full ${width} flex-col border border-linen bg-paper ${fullScreenOnPhones ? 'h-dvh rounded-none pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] sm:h-auto sm:rounded-3xl sm:py-0' : 'max-h-[92vh] rounded-t-3xl sm:rounded-3xl'} text-charcoal shadow-[0_30px_80px_-30px_rgb(35_33_32/0.6)] outline-none sm:max-h-[88vh]`}
            initial={{ opacity: 0, y: 32, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: EASE_OUT } }}
            exit={{ opacity: 0, y: 20, scale: 0.98, transition: { duration: 0.2 } }}
          >
            {bare ? (
              <h2 id={titleId} className="sr-only">
                {title}
              </h2>
            ) : (
            <div className="flex items-start justify-between gap-4 border-b border-linen px-6 py-5 sm:px-7">
              <div className="min-w-0">
                <h2 id={titleId} className="font-serif text-3xl leading-tight font-medium">
                  {title}
                </h2>
                {description && <p className="mt-1 text-sm text-charcoal/75">{description}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={t('close')}
                className="-mt-1 -mr-2 flex size-9 shrink-0 items-center justify-center text-2xl leading-none text-charcoal/70 transition hover:rotate-90 hover:text-charcoal"
              >
                ×
              </button>
            </div>
            )}
            {bare ? children : <div className="overflow-y-auto px-6 py-6 sm:px-7">{children}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  )
}
