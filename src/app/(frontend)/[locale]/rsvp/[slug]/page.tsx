import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getRsvpData, RsvpInvitation } from '../RsvpInvitation'

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const [data, t] = await Promise.all([getRsvpData((await params).slug), getTranslations('Rsvp')])
  return { title: data ? t('metaTitle', { title: data.wedding.title }) : t('metaTitleFallback'), robots: { index: false } }
}

export default async function RsvpPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const data = await getRsvpData(slug)
  if (!data) notFound()
  return <RsvpInvitation slug={slug} data={data} />
}
