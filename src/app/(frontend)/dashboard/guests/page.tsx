import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'

import { Reveal } from '@/components/motion'
import { CopyLink } from '@/components/ui/CopyLink'
import { cardCls, eyebrowCls } from '@/components/ui/styles'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'

import { GuestManager, type GuestRow } from './GuestManager'

export const metadata: Metadata = { title: 'Guests' }

export default async function GuestsPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/admin/login?redirect=%2Fdashboard%2Fguests')
  const wedding = await resolveActiveWedding(user)
  if (!wedding) redirect('/dashboard')

  const back = (
    <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold">
      ← Dashboard
    </Link>
  )

  if (user.role === 'vendor') {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6 sm:pt-10">
        {back}
        <p className={`${cardCls} mt-4 px-6 py-10 text-center text-charcoal/75`}>The guest list is only available to the couple and their planners.</p>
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
          <h1 className="mt-1 font-serif text-4xl font-medium sm:text-5xl">Guest list</h1>
        </div>
        <div className="w-full sm:max-w-sm">
          <p className="mb-1.5 text-xs text-charcoal/75">Guests can RSVP themselves at:</p>
          <CopyLink path={`/rsvp/${wedding.slug}`} />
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
