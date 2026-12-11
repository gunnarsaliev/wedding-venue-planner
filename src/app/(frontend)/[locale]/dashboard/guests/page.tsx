import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { Reveal } from '@/components/motion'
import { CopyLink } from '@/components/ui/CopyLink'
import { Icon } from '@/components/ui/Icon'
import { cardCls, eyebrowCls } from '@/components/ui/styles'
import type { Locale } from '@/i18n/locales'
import { getPathname, Link, loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'

import { GuestManager, type GuestRow } from './GuestManager'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Guests')
  return { title: t('metaTitle') }
}

export default async function GuestsPage() {
  const [locale, t] = await Promise.all([getLocale() as Promise<Locale>, getTranslations('Guests')])
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/dashboard/guests'))
  const wedding = await resolveActiveWedding(user)
  if (!wedding) return localeRedirect({ href: '/dashboard', locale })

  const back = (
    <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold">
      {t('back')}
    </Link>
  )

  if (user.role === 'vendor') {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6 sm:pt-10">
        {back}
        <p className={`${cardCls} mt-4 px-6 py-10 text-center text-charcoal/75`}>{t('vendorBlocked')}</p>
      </div>
    )
  }

  const payload = await getPayloadClient()
  const asUser = { user, overrideAccess: false as const, depth: 0, pagination: false as const }
  const [guests, venues] = await Promise.all([
    payload.find({ collection: 'guests', where: { wedding: { equals: wedding.id } }, sort: 'fullName', limit: 5000, ...asUser }),
    payload.find({
      collection: 'locations',
      where: { wedding: { equals: wedding.id } },
      sort: 'name',
      limit: 200,
      select: { name: true },
      ...asUser,
    }),
  ])

  const rows: GuestRow[] = guests.docs.map((g) => ({
    id: g.id,
    fullName: g.fullName,
    slug: g.slug ?? null,
    email: g.email ?? null,
    phone: g.phone ?? null,
    side: g.side ?? null,
    groupOrFamily: g.groupOrFamily ?? null,
    guestType: g.guestType ?? 'Adult',
    rsvpStatus: g.rsvpStatus ?? 'Pending',
    tableNumber: g.tableNumber ?? null,
    dietaryRestrictions: g.dietaryRestrictions ?? null,
    needsAccommodation: Boolean(g.needsAccommodation),
    assignedHotel: typeof g.assignedHotel === 'object' ? (g.assignedHotel?.id ?? null) : (g.assignedHotel ?? null),
    songRequest: g.songRequest ?? null,
  }))

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
      {back}
      <Reveal immediate className="mt-2 flex flex-wrap items-end justify-between gap-4 border-b border-linen pb-6">
        <div>
          <p className={eyebrowCls}>{wedding.title}</p>
          <h1 className="mt-1 font-serif text-4xl font-medium sm:text-5xl">{t('heading')}</h1>
        </div>
        <div className="w-full sm:max-w-sm">
          <div className="mb-3 flex flex-wrap gap-2">
            <Link
              href="/dashboard/seating"
              className="group inline-flex min-h-10 items-center gap-2 border border-linen bg-white px-3 text-[11px] tracking-[0.15em] uppercase transition-colors hover:border-gold/60"
            >
              <Icon name="tableRound" className="text-gold" />
              {t('seatingLink')}
              <Icon name="arrowRight" className="transition-transform group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/dashboard/gifts"
              className="group inline-flex min-h-10 items-center gap-2 border border-linen bg-white px-3 text-[11px] tracking-[0.15em] uppercase transition-colors hover:border-gold/60"
            >
              <Icon name="heart" className="text-gold" />
              {t('giftsLink')}
              <Icon name="arrowRight" className="transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
          <p className="mb-1.5 text-xs text-charcoal/75">{t('publicLinkHint')}</p>
          <CopyLink path={getPathname({ href: `/rsvp/${wedding.slug}`, locale })} />
        </div>
      </Reveal>

      <GuestManager
        weddingId={wedding.id}
        weddingSlug={wedding.slug}
        estimatedGuests={wedding.estimatedGuests ?? null}
        guests={rows}
        venues={venues.docs.map((v) => ({ id: v.id, name: v.name }))}
      />
    </div>
  )
}
