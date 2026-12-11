'use client'

import { useChat } from '@ai-sdk/react'
import { DefaultChatTransport, getToolName, isToolUIPart, type UIMessage } from 'ai'
import { useLocale, useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import { celebrate } from '@/components/motion/Celebration'
import { EVE_CHATS_EVENT, EVE_MUTATING_TOOLS } from '@/lib/eve'

const MUTATING_TOOLS = new Set(EVE_MUTATING_TOOLS)

const HISTORY_KEY = 'eve-prompt-history'
const HISTORY_LIMIT = 50

/** Only the new message is sent; the server keeps the rest of the conversation. */
const transport = new DefaultChatTransport<UIMessage>({
  api: '/api/chat',
  prepareSendMessagesRequest: ({ id, messages, body }) => {
    const last = messages[messages.length - 1]
    return { body: { ...body, id, message: { id: last.id, role: last.role, parts: last.parts } } }
  },
})

function loadHistory(): string[] {
  try {
    const saved = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((x): x is string => typeof x === 'string') : []
  } catch {
    return []
  }
}

/** Reads the MCP text result of a tool call (`{ content: [{ type: 'text', text }] }`) as JSON. */
function toolResult(output: unknown): Record<string, unknown> | null {
  const text = (output as { content?: { type: string; text?: string }[] } | undefined)?.content?.find((c) => c.type === 'text')?.text
  try {
    return text ? (JSON.parse(text) as Record<string, unknown>) : null
  } catch {
    return null
  }
}

/** One conversation with Eve, shared by the side panel and the full chat page. */
export function useEveChat({
  chatId,
  weddingId,
  currency,
  initialMessages,
  onMutated,
}: {
  chatId: string
  weddingId: number | null
  currency: string
  initialMessages?: UIMessage[]
  /** Eve changed wedding data, so anything on screen may be out of date. */
  onMutated: () => void
}) {
  const t = useTranslations('Eve')
  const locale = useLocale()
  const [input, setInput] = useState('')
  const inputRef = useRef<HTMLTextAreaElement>(null)
  // Prompt history for ↑/↓ (oldest → newest), the current position in it, and the unsent draft
  const historyRef = useRef<string[] | null>(null)
  const historyIndexRef = useRef<number | null>(null)
  const draftRef = useRef('')

  const { messages, setMessages, sendMessage, status, stop, error, clearError } = useChat({
    id: chatId,
    messages: initialMessages,
    transport,
    onFinish: ({ message }) => {
      const mutated = message.parts.some((p) => isToolUIPart(p) && MUTATING_TOOLS.has(getToolName(p)) && p.state === 'output-available')
      if (mutated) onMutated()

      // Celebrate money Eve recorded, like the dashboard does
      for (const p of message.parts) {
        if (!isToolUIPart(p) || getToolName(p) !== 'logFunding' || p.state !== 'output-available') continue
        const result = toolResult(p.output)
        const args = (p.input ?? {}) as { receivedAmount?: number; pledgedAmount?: number; fundingSource?: string }
        const amount = args.receivedAmount ?? args.pledgedAmount ?? 0
        if (result?.ok !== false && amount > 0) {
          celebrate({ amount, source: args.fundingSource ?? t('aContributor'), received: args.receivedAmount !== undefined, currency })
        }
      }
    },
  })

  // The question is saved before the reply starts, so by now the chat belongs in Recents
  useEffect(() => {
    if (status === 'streaming' || status === 'error') window.dispatchEvent(new Event(EVE_CHATS_EVENT))
  }, [status])

  const busy = status === 'submitted' || status === 'streaming'

  /** Returns false when there was nothing to send. */
  const send = (text: string) => {
    const trimmed = text.trim()
    if (!trimmed || busy || !weddingId) return false
    clearError()
    void sendMessage({ text: trimmed }, { body: { weddingId, locale } })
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
    return true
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

  return { chat: { messages, setMessages, status, busy, stop, error, input, setInput, send, navigateHistory }, inputRef }
}

export type EveChatState = ReturnType<typeof useEveChat>['chat']
