import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { getRsvpData, getRsvpGuest, RsvpInvitation } from '../../RsvpInvitation'

type Params = Promise<{ slug: string; guest: string }>

async function load(params: Params) {
  const { slug, guest: guestSlug } = await params
  const data = await getRsvpData(slug)
  const guest = data ? await getRsvpGuest(data.wedding.id, guestSlug) : null
  return { slug, data, guest }
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const [{ data, guest }, t] = await Promise.all([load(params), getTranslations('Rsvp')])
  return {
    title: data && guest ? t('metaTitleGuest', { name: guest.fullName, title: data.wedding.title }) : t('metaTitleFallback'),
    robots: { index: false },
  }
}

/** A guest's personal RSVP link: /rsvp/[wedding]/[guest], with their details prefilled. */
export default async function GuestRsvpPage({ params }: { params: Params }) {
  const { slug, data, guest } = await load(params)
  if (!data || !guest) notFound()
  return <RsvpInvitation slug={slug} data={data} guest={guest} />
}
