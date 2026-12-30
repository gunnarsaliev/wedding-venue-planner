import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { PageShell } from '@/components/ui/Hero'
import { cardCls } from '@/components/ui/styles'
import type { Locale } from '@/i18n/locales'
import { Link, loginHref, redirect as localeRedirect } from '@/i18n/navigation'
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
    <PageShell person={{ name: user.name, city: wedding.city }} title={t('heading')} subtitle={t('summary', { yes: rows.filter((g) => g.rsvpStatus === 'Attending').length, waiting: rows.filter((g) => g.rsvpStatus === 'Pending').length })}>
      <GuestManager
        weddingId={wedding.id}
        weddingSlug={wedding.slug}
        guests={rows}
        venues={venues.docs.map((v) => ({ id: v.id, name: v.name }))}
      />
    </PageShell>
  )
}
