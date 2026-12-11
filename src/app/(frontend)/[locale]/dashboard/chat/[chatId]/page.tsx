import type { Metadata } from 'next'
import { notFound, redirect } from 'next/navigation'
import { getLocale } from 'next-intl/server'
import { cache } from 'react'
import { z } from 'zod'

import { EveChatPage } from '@/components/ai/EveChatPage'
import type { Locale } from '@/i18n/locales'
import { loginHref } from '@/i18n/navigation'
import { loadChat } from '@/lib/chat/service'
import { CHAT_PATH } from '@/lib/eve'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'

type Props = { params: Promise<{ chatId: string }> }

const getChat = cache(async (chatId: string) => {
  const user = await getCurrentUser()
  if (!user || !z.uuid().safeParse(chatId).success) return null
  return loadChat(await getPayloadClient(), user, chatId)
})

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const chat = await getChat((await params).chatId)
  return { title: chat?.title, robots: { index: false } }
}

export default async function SavedChatPage({ params }: Props) {
  const { chatId } = await params
  const user = await getCurrentUser()
  if (!user) redirect(loginHref((await getLocale()) as Locale, `${CHAT_PATH}/${chatId}`))
  const chat = await getChat(chatId)
  if (!chat) notFound()
  // A chat stays with its own wedding, whichever one is open in the workspace
  const wedding = await resolveActiveWedding(user, chat.weddingId)
  return <EveChatPage weddingId={chat.weddingId} weddingTitle={wedding?.title ?? null} currency={wedding?.currency ?? 'EUR'} chat={chat} />
}
