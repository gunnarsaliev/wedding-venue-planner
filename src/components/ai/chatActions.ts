'use server'

import type { UIMessage } from 'ai'
import { getLocale } from 'next-intl/server'
import { z } from 'zod'

import { redirect } from '@/i18n/navigation'
import { deleteChat, listChats, loadChat, type ChatSummary } from '@/lib/chat/service'
import { CHAT_PATH } from '@/lib/eve'
import { rememberActiveWedding } from '@/lib/onboarding/finishOnboarding'
import { getCurrentUser, getPayloadClient } from '@/lib/session'

const chatId = z.uuid()

/** The signed-in user's own chats, newest first; null when they can't be loaded. */
export async function listChatsAction(input: { weddingId?: number; limit?: number } = {}): Promise<ChatSummary[] | null> {
  const options = z.object({ weddingId: z.number().int().positive().optional(), limit: z.number().int().min(1).max(500).optional() }).parse(input)
  const user = await getCurrentUser()
  if (!user) return null
  try {
    return await listChats(await getPayloadClient(), user, options)
  } catch (error) {
    console.error('[chats] list', error)
    return null
  }
}

export async function deleteChatAction(id: string): Promise<{ ok: boolean }> {
  const user = await getCurrentUser()
  if (!user) return { ok: false }
  try {
    await deleteChat(await getPayloadClient(), user, chatId.parse(id))
    return { ok: true }
  } catch (error) {
    console.error('[chats] delete', error)
    return { ok: false }
  }
}

/** Picks up a reply that was still being written when the page opened. */
export async function pendingReplyAction(id: string): Promise<UIMessage[] | null> {
  const user = await getCurrentUser()
  const chat = user && (await loadChat(await getPayloadClient(), user, chatId.parse(id)))
  return chat && chat.messages.at(-1)?.role === 'assistant' ? chat.messages : null
}

/** Opens a chat about another wedding: the rest of the workspace switches to that wedding too. */
export async function openChatAction(id: string) {
  const user = await getCurrentUser()
  const chat = user && (await loadChat(await getPayloadClient(), user, chatId.parse(id)))
  if (chat) await rememberActiveWedding(chat.weddingId)
  redirect({ href: chat ? `${CHAT_PATH}/${chat.id}` : CHAT_PATH, locale: await getLocale() })
}
