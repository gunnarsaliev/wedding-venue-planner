'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useId, useRef, useState } from 'react'

import { EASE_OUT } from '@/components/motion'
import { Icon } from '@/components/ui/Icon'
import type { TaskPriority } from '@/lib/constants'
import { initials } from '@/lib/team/logic'
import type { TaskPerson } from '@/lib/tasks/logic'

import { PRIORITY_STYLE, STATUS_STYLE } from './task-styles'

export { PRIORITY_STYLE, STATUS_STYLE }

/* ------------------------------------------------------------------ */
/* Styles                                                              */
/* ------------------------------------------------------------------ */

export const chipCls = (on: boolean) =>
  `inline-flex min-h-9 shrink-0 items-center gap-1.5 border px-3 text-xs transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold ${
    on ? 'border-sage bg-sage text-ivory' : 'border-charcoal/20 bg-white text-charcoal/80 hover:border-gold/60'
  }`

export const toolBtnCls =
  'inline-flex min-h-10 shrink-0 items-center gap-2 border border-charcoal/20 bg-white px-3 text-sm transition hover:border-gold/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold aria-expanded:border-sage'

export const fieldLabelCls = 'text-[11px] font-medium tracking-[0.18em] text-charcoal/70 uppercase'

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

const AVATAR_TONES = ['bg-[#f3e3d3]', 'bg-[#e4edd2]', 'bg-[#f4dbea]', 'bg-[#e2e6f2]', 'bg-[#f8eec4]']

export function Avatar({ person, size = 'size-7' }: { person: TaskPerson | null; size?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`flex ${size} shrink-0 items-center justify-center rounded-full border-2 border-paper text-[10px] font-semibold text-charcoal/70 ${person ? AVATAR_TONES[person.id % AVATAR_TONES.length] : 'bg-linen'}`}
    >
      {person ? initials(person.name) : '?'}
    </span>
  )
}

export function AvatarStack({ people, max = 3 }: { people: TaskPerson[]; max?: number }) {
  if (people.length === 0) return null
  return (
    <span className="flex shrink-0 -space-x-2" title={people.map((p) => p.name).join(', ')}>
      <span className="sr-only">{people.map((p) => p.name).join(', ')}</span>
      {people.slice(0, max).map((p) => (
        <Avatar key={p.id} person={p} />
      ))}
      {people.length > max && (
        <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-full border-2 border-paper bg-linen text-[10px] font-medium">
          +{people.length - max}
        </span>
      )}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Popover                                                             */
/* ------------------------------------------------------------------ */

/**
 * A button with a small panel under it. Closes on Escape (focus returns to the
 * button), on a click outside, or when `children` calls `close`.
 */
export function Popover({
  label,
  button,
  buttonClassName = toolBtnCls,
  align = 'start',
  panelClassName = 'w-64',
  children,
}: {
  label: string
  button: React.ReactNode
  buttonClassName?: string
  align?: 'start' | 'end'
  panelClassName?: string
  children: (close: () => void) => React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  // Where the panel fits: under the button, or above it near the bottom of the screen
  const [place, setPlace] = useState<{ up: boolean; maxHeight?: number }>({ up: false })
  const rootRef = useRef<HTMLDivElement>(null)
  const panelId = useId()
  const buttonId = `${panelId}-button`

  useEffect(() => {
    if (!open) return
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
      document.getElementById(buttonId)?.focus()
    }
    document.addEventListener('pointerdown', onPointer)
    // Capture, so Escape closes the popover before an enclosing dialog sees it.
    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey, true)
    }
  }, [open, buttonId])

  return (
    <div ref={rootRef} className="relative">
      <button
        id={buttonId}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={(e) => {
          e.stopPropagation()
          const rect = e.currentTarget.getBoundingClientRect()
          // Keep clear of the floating tab bar on small screens
          const below = window.innerHeight - rect.bottom - (window.innerWidth < 1024 ? 96 : 16)
          const above = rect.top - 16
          const up = below < 320 && above > below
          setPlace({ up, maxHeight: Math.max(160, up ? above : below) })
          setOpen((o) => !o)
        }}
        className={buttonClassName}
      >
        {button}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            id={panelId}
            role="group"
            aria-label={label}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.18, ease: EASE_OUT } }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
            onClick={(e) => e.stopPropagation()}
            style={{ maxHeight: place.maxHeight }}
            className={`absolute z-40 ${place.up ? 'bottom-full mb-1.5' : 'top-full mt-1.5'} overflow-y-auto border border-linen bg-paper p-1.5 shadow-[0_18px_40px_-20px_rgb(35_33_32/0.5)] ${
              align === 'end' ? 'right-0' : 'left-0'
            } ${panelClassName}`}
          >
            {children(() => {
              setOpen(false)
              document.getElementById(buttonId)?.focus()
            })}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export function MenuHeading({ children }: { children: React.ReactNode }) {
  return <p className="px-2 pt-2 pb-1 text-[10px] font-medium tracking-[0.2em] text-charcoal/60 uppercase">{children}</p>
}

/** A toggle row in a popover: checkbox (`multi`) or radio look. */
export function MenuOption({
  selected,
  onClick,
  multi = true,
  children,
}: {
  selected: boolean
  onClick: () => void
  multi?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className="flex min-h-9 w-full items-center gap-2 px-2 text-left text-sm transition hover:bg-linen/70 focus-visible:bg-linen focus-visible:outline-none"
    >
      <span
        aria-hidden="true"
        className={`flex size-4 shrink-0 items-center justify-center border ${multi ? '' : 'rounded-full'} ${
          selected ? 'border-sage bg-sage text-ivory' : 'border-charcoal/30 bg-white'
        }`}
      >
        {selected && <Icon name="check" className="text-[10px]" />}
      </span>
      <span className="flex min-w-0 flex-1 items-center gap-2 truncate">{children}</span>
    </button>
  )
}

/* ------------------------------------------------------------------ */
/* Completion toggle                                                   */
/* ------------------------------------------------------------------ */

/** Round check, ringed in the task's priority colour until done. */
export function DoneToggle({
  done,
  priority,
  label,
  busy = false,
  onToggle,
  size = 'md',
}: {
  done: boolean
  priority: TaskPriority
  label: string
  busy?: boolean
  onToggle: () => void
  size?: 'md' | 'lg'
}) {
  const box = size === 'lg' ? 'size-7' : 'size-[22px]'
  return (
    <motion.button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={label}
      aria-busy={busy || undefined}
      whileTap={{ scale: 0.85 }}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      className="-m-2.5 flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-6px] focus-visible:outline-gold"
    >
      <span
        className={`flex ${box} items-center justify-center rounded-full border-2 transition-colors ${busy ? 'animate-pulse' : ''} ${
          done ? 'bg-brand border-transparent bg-origin-border text-white' : `${PRIORITY_STYLE[priority].ring} bg-white hover:bg-sage-soft`
        }`}
      >
        <svg viewBox="0 0 16 16" className="size-3.5" fill="none" stroke="currentColor" strokeWidth={2.5} aria-hidden="true">
          <motion.path d="M3 8.5l3.2 3L13 4.5" initial={false} animate={{ pathLength: done ? 1 : 0 }} transition={{ duration: 0.3, ease: EASE_OUT }} />
        </svg>
      </span>
    </motion.button>
  )
}
