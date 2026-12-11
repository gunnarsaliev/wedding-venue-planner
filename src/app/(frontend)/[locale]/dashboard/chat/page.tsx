import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { getLocale, getTranslations } from 'next-intl/server'

import { EveChatPage } from '@/components/ai/EveChatPage'
import type { Locale } from '@/i18n/locales'
import { loginHref } from '@/i18n/navigation'
import { CHAT_PATH } from '@/lib/eve'
import { getCurrentUser, resolveActiveWedding } from '@/lib/session'

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getTranslations('Eve'))('newChat'), robots: { index: false } }
}

export default async function NewChatPage() {
  const user = await getCurrentUser()
  if (!user) redirect(loginHref((await getLocale()) as Locale, CHAT_PATH))
  const wedding = await resolveActiveWedding(user)
  return <EveChatPage weddingId={wedding?.id ?? null} weddingTitle={wedding?.title ?? null} currency={wedding?.currency ?? 'EUR'} chat={null} />
}
