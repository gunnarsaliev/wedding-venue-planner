import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { cache } from 'react'

import { Rings } from '@/components/ui/Rings'
import { eyebrowCls } from '@/components/ui/styles'
import { getPayloadClient } from '@/lib/session'

import { RsvpForm } from '../RsvpForm'

const getData = cache(async (slug: string) => {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({
    collection: 'weddings',
    where: { slug: { equals: slug } },
    limit: 1,
    depth: 0,
    select: { title: true, city: true, weddingDate: true },
    overrideAccess: true,
  })
  const wedding = docs[0]
  if (!wedding) return null
  const timeline = await payload.find({
    collection: 'wedding-timeline',
    where: { and: [{ wedding: { equals: wedding.id } }, { audience: { equals: 'Public Guest Program' } }] },
    sort: 'timeSlot',
    limit: 50,
    depth: 0,
    select: { timeSlot: true, title: true, locationArea: true },
    overrideAccess: true,
  })
  return { wedding, timeline: timeline.docs }
})

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const data = await getData((await params).slug)
  return { title: data ? `RSVP — ${data.wedding.title}` : 'RSVP', robots: { index: false } }
}

export default async function RsvpPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const data = await getData(slug)
  if (!data) notFound()
  const { wedding, timeline } = data

  const date = wedding.weddingDate
    ? new Date(wedding.weddingDate).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : null

  return (
    <div className="mx-auto max-w-3xl px-4 pt-10 sm:px-6 sm:pt-16">
      <header className="text-center">
        <Rings className="mx-auto text-gold" size={64} />
        <p className={`mt-6 ${eyebrowCls}`}>You’re invited</p>
        <h1 className="mt-4 font-serif text-4xl leading-tight font-medium text-balance sm:text-6xl">{wedding.title}</h1>
        <div className="mx-auto my-6 h-px w-16 bg-gold" />
        {date && <p className="font-serif text-2xl italic">{date}</p>}
        {wedding.city && <p className="mt-1 text-sm tracking-[0.2em] text-charcoal/75 uppercase">{wedding.city}</p>}
      </header>

      {timeline.length > 0 && (
        <section className="mt-14" aria-labelledby="program-heading">
          <h2 id="program-heading" className="text-center font-serif text-3xl font-medium">
            The Program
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

      <section className="mt-14" aria-labelledby="rsvp-heading">
        <h2 id="rsvp-heading" className="mb-6 text-center font-serif text-3xl font-medium">
          Kindly respond
        </h2>
        <RsvpForm slug={slug} />
      </section>
    </div>
  )
}
