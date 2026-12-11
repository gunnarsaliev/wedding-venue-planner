import 'server-only'

import { unstable_cache } from 'next/cache'
import { cache } from 'react'

import { getPayloadClient } from '../session'
import { cacheTags } from './tags'

/**
 * Data for the public, unauthenticated pages (/rsvp, /submit-venue).
 * Cached across requests in the Next.js data cache and expired by the
 * collection hooks in `./hooks.ts`; `react.cache` dedupes within a render
 * (generateMetadata + page).
 */
export const getPublicWedding = cache((slug: string) =>
  unstable_cache(
    async () => {
      const payload = await getPayloadClient()
      const { docs } = await payload.find({
        collection: 'weddings',
        where: { slug: { equals: slug } },
        limit: 1,
        depth: 0,
        pagination: false,
        select: { slug: true, title: true, city: true, weddingDate: true, estimatedGuests: true, agencyName: true, currency: true, giftList: true },
        overrideAccess: true,
      })
      return docs[0] ?? null
    },
    ['public-wedding', slug],
    { tags: [cacheTags.publicWedding(slug)], revalidate: 3600 },
  )(),
)

/** The guest-facing program (timeline items marked "Public Guest Program"). */
export const getPublicTimeline = cache((weddingId: number) =>
  unstable_cache(
    async () => {
      const payload = await getPayloadClient()
      const { docs } = await payload.find({
        collection: 'wedding-timeline',
        where: { and: [{ wedding: { equals: weddingId } }, { audience: { equals: 'Public Guest Program' } }] },
        sort: 'timeSlot',
        limit: 50,
        depth: 0,
        pagination: false,
        select: { timeSlot: true, title: true, locationArea: true },
        overrideAccess: true,
      })
      return docs
    },
    ['public-timeline', String(weddingId)],
    { tags: [cacheTags.publicTimeline(weddingId)], revalidate: 3600 },
  )(),
)
