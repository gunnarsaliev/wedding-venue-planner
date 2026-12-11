import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'

import { getGiftListWedding, GiftListPage } from '../../GiftListPage'

type Params = Promise<{ slug: string }>

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const [wedding, t] = await Promise.all([getGiftListWedding((await params).slug), getTranslations('GiftList')])
  return { title: wedding ? t('metaTitle', { title: wedding.title }) : t('metaTitleFallback'), robots: { index: false } }
}

export default async function GiftsPage({ params }: { params: Params }) {
  return <GiftListPage slug={(await params).slug} />
}
