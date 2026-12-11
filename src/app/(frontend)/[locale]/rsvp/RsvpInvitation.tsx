import { getLocale, getTranslations } from 'next-intl/server'
import { cache } from 'react'

import { Icon } from '@/components/ui/Icon'
import { Rings } from '@/components/ui/Rings'
import { eyebrowCls } from '@/components/ui/styles'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { Link } from '@/i18n/navigation'
import { getPublicTimeline, getPublicWedding } from '@/lib/cache/publicData'
import { getPayloadClient } from '@/lib/session'

import { RsvpForm, type RsvpGuest } from './RsvpForm'

export const getRsvpData = cache(async (slug: string) => {
  const wedding = await getPublicWedding(slug)
  if (!wedding) return null
  return { wedding, timeline: await getPublicTimeline(wedding.id) }
})

export const getRsvpGuest = cache(async (weddingId: number, guestSlug: string): Promise<RsvpGuest | null> => {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({
    collection: 'guests',
    where: { and: [{ wedding: { equals: weddingId } }, { slug: { equals: guestSlug } }] },
    limit: 1,
    depth: 0,
    select: { slug: true, fullName: true, rsvpStatus: true, guestType: true, dietaryRestrictions: true, needsAccommodation: true, songRequest: true },
    overrideAccess: true,
  })
  const g = docs[0]
  if (!g?.slug) return null
  return {
    slug: g.slug,
    fullName: g.fullName,
    rsvpStatus: g.rsvpStatus,
    guestType: g.guestType,
    dietaryRestrictions: g.dietaryRestrictions,
    needsAccommodation: g.needsAccommodation,
    songRequest: g.songRequest,
  }
})

type RsvpData = NonNullable<Awaited<ReturnType<typeof getRsvpData>>>

export async function RsvpInvitation({ slug, data, guest }: { slug: string; data: RsvpData; guest?: RsvpGuest }) {
  const { wedding, timeline } = data
  const [t, locale] = await Promise.all([getTranslations('Rsvp'), getLocale()])

  const date = wedding.weddingDate
    ? new Date(wedding.weddingDate).toLocaleDateString(INTL_LOCALE[locale as Locale], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : null

  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6 sm:pt-16">
      <header className="text-center">
        <Rings className="mx-auto text-gold" size={64} />
        {guest && <p className="mt-6 font-serif text-2xl italic">{t('dear', { name: guest.fullName })}</p>}
        <p className={`${guest ? 'mt-3' : 'mt-6'} ${eyebrowCls}`}>{t('invited')}</p>
        <h1 className="mt-4 font-serif text-4xl leading-tight font-medium text-balance sm:text-6xl">{wedding.title}</h1>
        <div className="mx-auto my-6 h-px w-16 bg-gold" />
        {date && <p className="font-serif text-2xl italic">{date}</p>}
        {wedding.city && <p className="mt-1 text-sm tracking-[0.2em] text-charcoal/75 uppercase">{wedding.city}</p>}
      </header>

      {timeline.length > 0 && (
        <section className="mt-14" aria-labelledby="program-heading">
          <h2 id="program-heading" className="text-center font-serif text-3xl font-medium">
            {t('program')}
          </h2>
          <ol className="mx-auto mt-8 max-w-md">
            {timeline.map((item) => (
              <li key={item.id} className="grid grid-cols-[4.5rem_1fr] gap-4 border-l border-gold/40 py-3 pl-6">
                <span className="font-serif text-lg text-gold">{item.timeSlot}</span>
                <span>
                  <span className="block font-serif text-lg">{item.title}</span>
                  {item.locationArea && <span className="text-xs tracking-wide text-charcoal/70">{item.locationArea}</span>}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {wedding.giftList?.enabled && (
        <section className="mt-14 text-center" aria-labelledby="gifts-heading">
          <h2 id="gifts-heading" className="font-serif text-3xl font-medium">
            {t('giftsTitle')}
          </h2>
          <p className="mx-auto mt-3 max-w-md text-charcoal/75">{t('giftsBody')}</p>
          <Link
            href={guest ? `/rsvp/${slug}/${guest.slug}/gifts` : `/rsvp/${slug}/gifts`}
            className="group mt-5 inline-flex min-h-11 items-center gap-2 border border-charcoal px-5 text-[11px] tracking-[0.18em] uppercase transition-colors hover:bg-charcoal hover:text-ivory"
          >
            <Icon name="heart" className="text-gold" />
            {t('giftsLink')}
            <Icon name="arrowRight" className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        </section>
      )}

      <section className="mt-14" aria-labelledby="rsvp-heading">
        <h2 id="rsvp-heading" className="mb-6 text-center font-serif text-3xl font-medium">
          {t('respond')}
        </h2>
        <RsvpForm slug={slug} guest={guest} />
      </section>
    </div>
  )
}
