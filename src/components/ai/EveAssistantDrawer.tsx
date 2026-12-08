'use client'

import { useChat } from '@ai-sdk/react'
import { getToolName, isToolUIPart, type UIMessage } from 'ai'
import { AnimatePresence, motion } from 'motion/react'
import { useRouter } from 'next/navigation'
import React, { useEffect, useRef, useState } from 'react'

import { EASE_OUT } from '@/components/motion'
import { celebrate } from '@/components/motion/Celebration'

import { EVE_MUTATING_TOOLS, EVE_OPEN_COOKIE, EVE_OPEN_EVENT, EVE_WIDTH_CLOSED, EVE_WIDTH_OPEN } from '@/lib/eve'

const MUTATING_TOOLS = new Set(EVE_MUTATING_TOOLS)

const STARTERS = [
  'Summarize our Total Funding vs. Expenses',
  'Add guests: Aunt Maria and Uncle Ivan (Groom’s side, vegetarian)',
  'The groom’s parents sent €2,000 for the wedding',
  'Compare our venues (corkage, cake & room discounts)',
  'What tasks should we tackle this week?',
  'Help us write our wedding vows',
]

const TOOL_LABELS: Record<string, [running: string, done: string]> = {
  getWeddingOverview: ['Reviewing your workspace…', 'Reviewed your workspace'],
  listGuests: ['Checking the guest list…', 'Checked the guest list'],
  addGuests: ['Adding guests…', 'Guests added'],
  updateGuest: ['Updating a guest…', 'Guest updated'],
  listTasks: ['Checking your checklist…', 'Checked your checklist'],
  addTask: ['Adding a task…', 'Task added'],
  updateTask: ['Updating a task…', 'Task updated'],
  listBudget: ['Reviewing your budget…', 'Reviewed your budget'],
  logFunding: ['Recording funding…', 'Funding recorded'],
  logExpense: ['Recording an expense…', 'Expense recorded'],
  compareVenues: ['Comparing venues…', 'Compared venues'],
  getTimeline: ['Checking the timeline…', 'Checked the timeline'],
  addTimelineItem: ['Updating the timeline…', 'Timeline updated'],
}

const DESKTOP_OPEN = EVE_WIDTH_OPEN
const DESKTOP_CLOSED = EVE_WIDTH_CLOSED

const HISTORY_KEY = 'eve-prompt-history'
const HISTORY_LIMIT = 50

function loadHistory(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

type Props = { userName: string; weddingId: number | null; weddingTitle: string | null; currency?: string; initialOpen: boolean }

/** Reads the MCP text result of a tool call (`{ content: [{ type: 'text', text }] }`) as JSON. */
function toolResult(output: unknown): Record<string, unknown> | null {
  const text = (output as { content?: { type: string; text?: string }[] } | undefined)?.content?.find((c) => c.type === 'text')?.text
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export function EveAssistantDrawer({ userName, weddingId, weddingTitle, currency = 'EUR', initialOpen }: Props) {
  const router = useRouter()
  const [desktopOpen, setDesktopOpen] = useState(initialOpen)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [input, setInput] = useState('')
  const scrollRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  // Prompt history for ↑/↓ (oldest → newest), the current position in it, and the unsent draft
  const historyRef = useRef<string[] | null>(null)
  const historyIndexRef = useRef<number | null>(null)
  const draftRef = useRef('')

  const { messages, sendMessage, status, stop, error, clearError } = useChat({
    id: `eve-${weddingId ?? 'none'}`, // a fresh conversation per wedding
    onFinish: ({ message }) => {
      const mutated = message.parts.some(
        (p) => isToolUIPart(p) && MUTATING_TOOLS.has(getToolName(p)) && p.state === 'output-available',
      )
      if (mutated) router.refresh()

      // Celebrate money Eve recorded, like the dashboard does
      for (const p of message.parts) {
        if (!isToolUIPart(p) || getToolName(p) !== 'logFunding' || p.state !== 'output-available') continue
        const result = toolResult(p.output)
        const input = (p.input ?? {}) as { receivedAmount?: number; pledgedAmount?: number; fundingSource?: string }
        const amount = input.receivedAmount ?? input.pledgedAmount ?? 0
        if (result?.ok !== false && amount > 0) {
          celebrate({ amount, source: input.fundingSource ?? 'a contributor', received: input.receivedAmount !== undefined, currency })
        }
      }
    },
  })

  const busy = status === 'submitted' || status === 'streaming'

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
  }, [])

  // Esc closes the mobile drawer
  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMobileOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileOpen])

  const send = (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || busy) return
    clearError()
    sendMessage({ text: trimmed }, { body: { weddingId } })
    setInput('')

    const history = (historyRef.current ??= loadHistory())
    if (history.at(-1) !== trimmed) history.push(trimmed)
    if (history.length > HISTORY_LIMIT) history.splice(0, history.length - HISTORY_LIMIT)
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history))
    } catch {
      // storage full or disabled: history still works for this session
    }
    historyIndexRef.current = null
    draftRef.current = ''
  }

  /** ↑/↓ recall previous prompts, like a terminal. Returns true when it handled the key. */
  const navigateHistory = (direction: 'up' | 'down', el: HTMLTextAreaElement) => {
    // In a multi-line message, only jump when the caret is on the first (↑) or last (↓) line
    const { selectionStart, selectionEnd, value } = el
    if (selectionStart !== selectionEnd) return false
    if (direction === 'up' && value.slice(0, selectionStart).includes('\n')) return false
    if (direction === 'down' && value.slice(selectionEnd).includes('\n')) return false

    const history = (historyRef.current ??= loadHistory())
    const index = historyIndexRef.current
    let next: number | null
    if (direction === 'up') {
      if (history.length === 0 || index === 0) return false
      if (index === null) draftRef.current = value
      next = index === null ? history.length - 1 : index - 1
    } else {
      if (index === null) return false
      next = index + 1 < history.length ? index + 1 : null
    }

    historyIndexRef.current = next
    const text = next === null ? draftRef.current : history[next]
    setInput(text)
    requestAnimationFrame(() => el.setSelectionRange(text.length, text.length))
    return true
  }

  const panel = (
    <div className="flex h-full flex-col bg-paper">
      <div className="flex items-center justify-between border-b border-linen px-5 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
        <div className="min-w-0">
          <p className="font-serif text-2xl leading-none font-medium">
            Eve <span className="text-gold">✦</span>
          </p>
          <p className="mt-1 truncate text-[11px] tracking-[0.12em] text-charcoal/70 uppercase">
            {weddingTitle ? `Planning · ${weddingTitle}` : 'Your planning assistant'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setDesktopOpen(false)
            setMobileOpen(false)
          }}
          aria-label="Close Eve"
          className="-mr-2 flex size-11 items-center justify-center text-2xl leading-none text-charcoal/70 transition hover:rotate-90 hover:text-charcoal"
        >
          ×
        </button>
      </div>

      <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto px-5 py-5" aria-live="polite">
        {messages.length === 0 && (
          <div>
            <p className="font-serif text-lg leading-snug">
              Hello {userName.split(' ')[0]}. I can check your budget, compare venues, keep your
              checklist moving and help with vows and vendor emails.
            </p>
            {weddingId ? (
              <ul className="mt-5 space-y-2">
                {STARTERS.map((s, i) => (
                  <motion.li key={s} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0, transition: { delay: 0.05 * i, duration: 0.4, ease: EASE_OUT } }}>
                    <button
                      type="button"
                      onClick={() => send(s)}
                      className="min-h-11 w-full border border-linen bg-white px-3 py-2.5 text-left text-sm transition hover:-translate-x-0.5 hover:border-gold/60 hover:bg-ivory"
                    >
                      {s}
                    </button>
                  </motion.li>
                ))}
              </ul>
            ) : (
              <p className="mt-4 text-sm text-charcoal/75">Create or select a wedding on the dashboard to get started.</p>
            )}
          </div>
        )}

        {messages.map((m) => (
          <motion.div key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, ease: EASE_OUT }}>
            <Message message={m} />
          </motion.div>
        ))}

        <AnimatePresence>
          {status === 'submitted' && (
            <motion.p
              key="thinking"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2 text-sm text-charcoal/75 italic"
            >
              <span className="flex gap-1" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <motion.span
                    key={i}
                    className="size-1.5 rounded-full bg-gold"
                    animate={{ y: [0, -4, 0], opacity: [0.5, 1, 0.5] }}
                    transition={{ duration: 0.9, repeat: Infinity, delay: i * 0.15 }}
                  />
                ))}
              </span>
              Eve is thinking…
            </motion.p>
          )}
        </AnimatePresence>
        {error && (
          <p role="alert" className="border-l-2 border-red-700/60 bg-red-50/60 px-3 py-2 text-sm text-red-900">
            Eve couldn’t respond just now. Please try again.
          </p>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          send(input)
        }}
        className="border-t border-linen p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      >
        <div className="flex items-end gap-2 border border-linen bg-white p-2 focus-within:border-sage">
          <label htmlFor="eve-input" className="sr-only">
            Message Eve
          </label>
          <textarea
            id="eve-input"
            ref={inputRef}
            rows={1}
            value={input}
            disabled={!weddingId}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.nativeEvent.isComposing) return
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send(input)
              } else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey && !e.altKey && !e.metaKey && !e.ctrlKey) {
                if (navigateHistory(e.key === 'ArrowUp' ? 'up' : 'down', e.currentTarget)) e.preventDefault()
              }
            }}
            placeholder={weddingId ? 'Ask Eve anything… (↑ for previous)' : 'No wedding selected'}
            className="max-h-32 min-h-[2.25rem] flex-1 resize-none bg-transparent px-2 py-1.5 text-base focus:outline-none sm:text-sm"
          />
          {busy ? (
            <button type="button" onClick={stop} className="min-h-10 shrink-0 bg-charcoal px-3 py-2 text-[11px] tracking-[0.15em] text-ivory uppercase">
              Stop
            </button>
          ) : (
            <button
              type="submit"
              disabled={!input.trim() || !weddingId}
              className="min-h-10 shrink-0 bg-sage px-3 py-2 text-[11px] tracking-[0.15em] text-ivory uppercase transition hover:bg-sage-dark active:scale-95 disabled:opacity-40"
            >
              Send
            </button>
          )}
        </div>
      </form>
    </div>
  )

  return (
    <>
      {/* Desktop: docked right-hand panel / vertical tab */}
      <aside
        aria-label="Eve, AI wedding assistant"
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
            aria-label="Open Eve, your AI wedding assistant"
          >
            <span className="text-gold">✦</span>
            <span className="text-[11px] tracking-[0.3em] uppercase [writing-mode:vertical-rl]">Ask Eve</span>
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
              aria-label="Eve, AI wedding assistant"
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

function Message({ message }: { message: UIMessage }) {
  const isUser = message.role === 'user'
  return (
    <div className={isUser ? 'flex justify-end' : ''}>
      <div className={isUser ? 'max-w-[85%] bg-sage px-3.5 py-2.5 text-[15px] text-ivory sm:text-sm' : 'w-full space-y-2 text-[15px] leading-relaxed sm:text-sm'}>
        {message.parts.map((part, i) => {
          if (part.type === 'text') {
            return isUser ? <p key={i} className="whitespace-pre-wrap">{part.text}</p> : <RichText key={i} text={part.text} />
          }
          if (isToolUIPart(part)) {
            const name = getToolName(part)
            const [running, done] = TOOL_LABELS[name] ?? ['Working…', 'Done']
            const finished = part.state === 'output-available'
            const failed = part.state === 'output-error'
            return (
              <p key={i} className="flex items-center gap-2 text-[11px] tracking-[0.1em] text-charcoal/70 uppercase">
                <span className={`size-1.5 rounded-full ${failed ? 'bg-red-700' : finished ? 'bg-sage' : 'animate-pulse bg-gold'}`} />
                {failed ? 'Couldn’t complete that step' : finished ? done : running}
              </p>
            )
          }
          return null
        })}
      </div>
    </div>
  )
}

/** Minimal, safe markdown: paragraphs, bullet/numbered lists, **bold**, headings. */
function RichText({ text }: { text: string }) {
  const blocks = text.trim().split(/\n{2,}/)
  return (
    <>
      {blocks.map((block, bi) => {
        const lines = block.split('\n')
        if (lines.every((l) => /^\s*([-*•]|\d+\.)\s+/.test(l))) {
          const ordered = /^\s*\d+\./.test(lines[0])
          const Tag = ordered ? 'ol' : 'ul'
          return (
            <Tag key={bi} className={`space-y-1 pl-5 ${ordered ? 'list-decimal' : 'list-disc marker:text-gold'}`}>
              {lines.map((l, li) => (
                <li key={li}>{inline(l.replace(/^\s*([-*•]|\d+\.)\s+/, ''))}</li>
              ))}
            </Tag>
          )
        }
        const heading = block.match(/^#{1,4}\s+(.*)$/)
        if (heading && lines.length === 1) {
          return (
            <p key={bi} className="font-serif text-lg font-medium">
              {inline(heading[1])}
            </p>
          )
        }
        return (
          <p key={bi} className="whitespace-pre-wrap">
            {inline(block)}
          </p>
        )
      })}
    </>
  )
}

function inline(text: string): React.ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((seg, i) =>
    seg.startsWith('**') && seg.endsWith('**') ? <strong key={i}>{seg.slice(2, -2)}</strong> : seg,
  )
}
