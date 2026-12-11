import 'server-only'

import type { UIMessage } from 'ai'
import type { Payload, Where } from 'payload'

import { canAccessWedding, getAllowedWeddingIds, isSuperAdmin } from '@/access/workspaceAccess'
import { relId } from '@/lib/relation'
import type { EveChat, User } from '@/payload-types'

import { chatTitle, withReply, withUserMessage } from './logic'

/*
 * The collection is closed for writing, so everything here uses overrideAccess.
 * Every query is limited to the given user's own chats, about weddings they can still open.
 */

export type ChatSummary = { id: string; title: string; weddingId: number; lastMessageAt: string }
export type SavedChat = ChatSummary & {
  messages: UIMessage[]
  /** Eve is probably still writing: the last message is a recent question. */
  pending: boolean
}

/** The chat route may run this long (see maxDuration in api/chat). */
const REPLY_WINDOW_MS = 65_000

const messagesOf = (chat: EveChat) => (Array.isArray(chat.messages) ? (chat.messages as unknown as UIMessage[]) : [])
const summary = (c: Pick<EveChat, 'chatId' | 'title' | 'wedding' | 'lastMessageAt'>): ChatSummary => ({
  id: c.chatId,
  title: c.title,
  weddingId: relId(c.wedding)!,
  lastMessageAt: c.lastMessageAt,
})

/** The user's chats, newest first: about one wedding, or all of them. */
export async function listChats(payload: Payload, user: User, { weddingId, limit = 500 }: { weddingId?: number; limit?: number } = {}): Promise<ChatSummary[]> {
  const and: Where[] = [{ user: { equals: user.id } }]
  if (weddingId) and.push({ wedding: { equals: weddingId } })
  if (!isSuperAdmin(user)) {
    const allowed = await getAllowedWeddingIds(payload, user)
    if (!allowed.length) return []
    and.push({ wedding: { in: allowed } })
  }
  const { docs } = await payload.find({
    collection: 'eve-chats',
    where: { and },
    sort: '-lastMessageAt',
    limit,
    pagination: false,
    depth: 0,
    select: { chatId: true, title: true, wedding: true, lastMessageAt: true },
    overrideAccess: true,
  })
  return docs.map(summary)
}

async function findByChatId(payload: Payload, chatId: string): Promise<EveChat | null> {
  const { docs } = await payload.find({ collection: 'eve-chats', where: { chatId: { equals: chatId } }, limit: 1, depth: 0, overrideAccess: true })
  return docs[0] ?? null
}

/** One of the user's own chats, or null when it isn't theirs or they left the wedding. */
async function findOwn(payload: Payload, user: User, chatId: string): Promise<EveChat | null> {
  const chat = await findByChatId(payload, chatId)
  if (!chat || relId(chat.user) !== user.id) return null
  return (await canAccessWedding(payload, user, relId(chat.wedding)!)) ? chat : null
}

export async function loadChat(payload: Payload, user: User, chatId: string): Promise<SavedChat | null> {
  const chat = await findOwn(payload, user, chatId)
  if (!chat) return null
  const messages = messagesOf(chat)
  return { ...summary(chat), messages, pending: messages.at(-1)?.role === 'user' && Date.now() - Date.parse(chat.lastMessageAt) < REPLY_WINDOW_MS }
}

export async function deleteChat(payload: Payload, user: User, chatId: string): Promise<void> {
  await payload.delete({
    collection: 'eve-chats',
    where: { and: [{ chatId: { equals: chatId } }, { user: { equals: user.id } }] },
    overrideAccess: true,
  })
}

/** Which wedding a chat belongs to; `taken` when the id is someone else's. */
export async function chatWedding(payload: Payload, user: User, chatId: string): Promise<{ weddingId: number | null; taken: boolean }> {
  const chat = await findByChatId(payload, chatId)
  if (!chat) return { weddingId: null, taken: false }
  if (relId(chat.user) !== user.id) return { weddingId: null, taken: true }
  return { weddingId: relId(chat.wedding), taken: false }
}

/** Saves the user's message (creating the chat on the first one) and returns the whole conversation. */
export async function saveQuestion(
  payload: Payload,
  user: User,
  { chatId, weddingId, message, text }: { chatId: string; weddingId: number; message: UIMessage; text: string },
): Promise<UIMessage[]> {
  const lastMessageAt = new Date().toISOString()
  const chat = await findByChatId(payload, chatId)
  if (chat) {
    const messages = withUserMessage(messagesOf(chat), message)
    await payload.update({ collection: 'eve-chats', id: chat.id, data: { messages: messages as never, lastMessageAt }, depth: 0, overrideAccess: true })
    return messages
  }
  await payload.create({
    collection: 'eve-chats',
    data: { chatId, user: user.id, wedding: weddingId, title: chatTitle(text), messages: [message] as never, lastMessageAt },
    depth: 0,
    overrideAccess: true,
  })
  return [message]
}

export async function saveReply(payload: Payload, { chatId, questionId, reply }: { chatId: string; questionId: string; reply: UIMessage }): Promise<void> {
  const chat = await findByChatId(payload, chatId)
  if (!chat) return // deleted while Eve was writing
  const messages = withReply(messagesOf(chat), questionId, reply)
  await payload.update({ collection: 'eve-chats', id: chat.id, data: { messages: messages as never }, depth: 0, overrideAccess: true })
}
