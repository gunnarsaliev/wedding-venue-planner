import type { UIMessage } from 'ai'

/** Pure rules for saved Eve conversations (no I/O). */

export const TITLE_LENGTH = 60
/** How much of a long conversation Eve reads back on each turn. */
export const CONTEXT_MESSAGES = 60

/** A conversation is named after its first message, cut at a word. */
export function chatTitle(text: string): string {
  const line = text.replace(/\s+/g, ' ').trim()
  if (line.length <= TITLE_LENGTH) return line
  const cut = line.slice(0, TITLE_LENGTH)
  const space = cut.lastIndexOf(' ')
  return `${(space > TITLE_LENGTH / 2 ? cut.slice(0, space) : cut).trimEnd()}…`
}

/** Adds a user message, or replaces it when the same message is sent again. */
export function withUserMessage(messages: UIMessage[], message: UIMessage): UIMessage[] {
  const index = messages.findIndex((m) => m.id === message.id)
  return index === -1 ? [...messages, message] : [...messages.slice(0, index), message]
}

/**
 * Puts Eve's reply right after the message it answers. The conversation may have
 * moved on while she was writing (Stop, then a new question), so it isn't simply appended.
 */
export function withReply(messages: UIMessage[], questionId: string, reply: UIMessage): UIMessage[] {
  if (!reply.parts.length) return messages
  const rest = messages.filter((m) => m.id !== reply.id)
  const index = rest.findIndex((m) => m.id === questionId)
  return index === -1 ? rest : [...rest.slice(0, index + 1), reply, ...rest.slice(index + 1)]
}

/** The latest part of a conversation, starting at a user message as models expect. */
export function recentContext(messages: UIMessage[], max = CONTEXT_MESSAGES): UIMessage[] {
  const recent = messages.slice(-max)
  const start = recent.findIndex((m) => m.role === 'user')
  return start === -1 ? [] : recent.slice(start)
}
