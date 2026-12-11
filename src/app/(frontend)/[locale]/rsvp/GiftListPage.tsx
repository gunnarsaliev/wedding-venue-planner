import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { Reveal } from '@/components/motion'
import { Rings } from '@/components/ui/Rings'
import { eyebrowCls } from '@/components/ui/styles'
import { Link } from '@/i18n/navigation'
import { getPublicWedding } from '@/lib/cache/publicData'
import { loadPublicGifts } from '@/lib/gifts/service'
import { getPayloadClient } from '@/lib/session'

import { GiftBoard } from './GiftBoard'
import { getRsvpGuest } from './RsvpInvitation'

/** Wedding with the gift list switched on, or null. */
export const getGiftListWedding = cache(async (slug: string) => {
  const wedding = await getPublicWedding(slug)
  return wedding?.giftList?.enabled ? wedding : null
})

/** Guest-facing wish list at /rsvp/[wedding]/gifts (and the personal /rsvp/[wedding]/[guest]/gifts). */
export async function GiftListPage({ slug, guestSlug }: { slug: string; guestSlug?: string }) {
  const wedding = await getGiftListWedding(slug)
  if (!wedding) notFound()
  const [t, guest, gifts] = await Promise.all([
    getTranslations('GiftList'),
    guestSlug ? getRsvpGuest(wedding.id, guestSlug) : Promise.resolve(null),
    loadPublicGifts(await getPayloadClient(), wedding.id),
  ])
  if (guestSlug && !guest) notFound()

  return (
    <div className="mx-auto max-w-5xl px-4 pt-10 sm:px-6 sm:pt-16">
      <Link href={guest ? `/rsvp/${slug}/${guest.slug}` : `/rsvp/${slug}`} className="text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold">
        {t('back')}
      </Link>
      <Reveal immediate className="mt-4 text-center">
        <Rings className="mx-auto text-gold" size={56} />
        {guest && <p className="mt-5 font-serif text-2xl italic">{t('dear', { name: guest.fullName })}</p>}
        <p className={`${guest ? 'mt-3' : 'mt-5'} ${eyebrowCls}`}>{t('eyebrow')}</p>
        <h1 className="mt-3 font-serif text-4xl leading-tight font-medium text-balance sm:text-5xl">{wedding.title}</h1>
        <div className="mx-auto my-6 h-px w-16 bg-gold" />
        <p className="mx-auto max-w-2xl font-serif text-lg leading-relaxed whitespace-pre-line text-charcoal/80 italic">{wedding.giftList?.note || t('defaultNote')}</p>
      </Reveal>
      <div className="mt-12">
        <GiftBoard slug={slug} gifts={gifts} currency={wedding.currency ?? 'EUR'} guestName={guest?.fullName} guestSlug={guest?.slug} />
      </div>
    </div>
  )
}
