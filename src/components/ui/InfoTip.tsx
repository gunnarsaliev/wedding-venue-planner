'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'

import { Icon } from './Icon'

/**
 * An "i" button with a tooltip bubble: opens on hover, keyboard focus or tap,
 * closes on leave, blur, Escape or scroll. The bubble is fixed-positioned so
 * scroll containers (tables, dialogs) can't clip it.
 */
export function InfoTip({ label, children, className = '' }: { label: string; children: ReactNode; className?: string }) {
  const id = useId()
  const ref = useRef<HTMLButtonElement>(null)
  const [pos, setPos] = useState<{ x: number; y: number; below: boolean } | null>(null)

  const show = useCallback(() => {
    const rect = ref.current?.getBoundingClientRect()
    if (!rect) return
    const below = rect.top < 72 // no room above: open underneath
    setPos({ x: rect.left + rect.width / 2, y: below ? rect.bottom + 8 : rect.top - 8, below })
  }, [])
  const hide = useCallback(() => setPos(null), [])

  useEffect(() => {
    if (!pos) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && hide()
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', hide, true)
    window.addEventListener('resize', hide)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', hide, true)
      window.removeEventListener('resize', hide)
    }
  }, [pos, hide])

  return (
    <>
      <button
        ref={ref}
        type="button"
        aria-label={label}
        aria-describedby={pos ? id : undefined}
        onPointerEnter={(e) => e.pointerType === 'mouse' && show()}
        onPointerLeave={(e) => e.pointerType === 'mouse' && hide()}
        onFocus={show}
        onBlur={hide}
        onClick={(e) => {
          e.stopPropagation() // inside clickable rows
          if (pos) hide()
          else show()
        }}
        className={`inline-flex size-5 shrink-0 items-center justify-center rounded-full align-middle text-[0.95em] text-charcoal/45 transition hover:text-sage focus-visible:text-sage focus-visible:outline-2 focus-visible:outline-gold ${className}`}
      >
        <Icon name="info" />
      </button>
      <AnimatePresence>
        {pos && (
          <motion.span
            id={id}
            role="tooltip"
            initial={{ opacity: 0, y: pos.below ? -4 : 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.1 } }}
            transition={{ duration: 0.15 }}
            style={{ left: pos.x, top: pos.y }}
            className={`pointer-events-none fixed z-[60] block w-max max-w-64 -translate-x-1/2 border border-linen bg-white px-3 py-2 text-left font-sans text-xs leading-relaxed font-normal tracking-normal text-charcoal normal-case shadow-lg ${
              pos.below ? '' : '-translate-y-full'
            }`}
          >
            {children}
          </motion.span>
        )}
      </AnimatePresence>
    </>
  )
}
