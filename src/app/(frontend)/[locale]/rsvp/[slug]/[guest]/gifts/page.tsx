import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { getGiftListWedding, GiftListPage } from '../../../GiftListPage'

type Params = Promise<{ slug: string; guest: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const [wedding, t] = await Promise.all([getGiftListWedding((await params).slug), getTranslations('GiftList')])
  return { title: wedding ? t('metaTitle', { title: wedding.title }) : t('metaTitleFallback'), robots: { index: false } }
}

/** Personal gift list link: the guest's name is filled in when reserving. */
export default async function GuestGiftsPage({ params }: { params: Params }) {
  const { slug, guest } = await params
  return <GiftListPage slug={slug} guestSlug={guest} />
}
