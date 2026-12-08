import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { eyebrowCls } from '@/components/ui/styles'
import { getPayloadClient } from '@/lib/session'

import { VenueIntake } from '../VenueIntakeForm'

const getWedding = cache(async (slug: string) => {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({
    collection: 'weddings',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    select: { title: true, city: true, weddingDate: true, estimatedGuests: true, agencyName: true },
    overrideAccess: true,
  })
  return docs[0] ?? null
})

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const wedding = await getWedding((await params).slug)
  return {
    title: wedding ? `Venue Questionnaire — ${wedding.title}` : 'Venue Questionnaire',
    robots: { index: false },
  }
}

export default async function SubmitVenuePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const wedding = await getWedding(slug)
  if (!wedding) notFound()

  const date = wedding.weddingDate
    ? new Date(wedding.weddingDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : null

  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6 sm:pt-16">
      <header className="text-center">
        <p className={eyebrowCls}>Venue Questionnaire</p>
        <h1 className="mt-5 font-serif text-4xl leading-tight font-medium text-balance sm:text-6xl">{wedding.title}</h1>
        <p className="mt-3 text-sm tracking-wide text-charcoal/75">
          {[date, wedding.city, wedding.estimatedGuests ? `~${wedding.estimatedGuests} guests` : null]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <div className="mx-auto my-7 h-px w-16 bg-gold" />
        <p className="mx-auto max-w-xl font-serif text-xl leading-relaxed text-charcoal/75">
          Thank you for considering this celebration. Please share your venue’s policies below.
          Only the venue name, type and city are required.
        </p>
      </header>
      <div className="mt-14">
        <VenueIntake slug={slug} />
      </div>
    </div>
  )
}
