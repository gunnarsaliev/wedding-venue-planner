import { revalidateTag } from 'next/cache'
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, PayloadRequest } from 'payload'

import type { Wedding, WeddingTimeline } from '../../payload-types'

import { relId } from '../relation'
import { cacheTags } from './tags'

/**
 * Expires cached data immediately (`expire: 0`): the next read is fresh, so
 * flows like "finish onboarding → redirect to dashboard" never see stale data.
 * Outside a Next.js request (migrations, seed scripts) there is no cache to
 * expire and Next throws, so that case is ignored.
 */
function expire(req: PayloadRequest, tags: string[]) {
  if (req.context.disableRevalidate) return
  for (const tag of tags) {
    try {
      revalidateTag(tag, { expire: 0 })
    } catch {
      // Not running inside Next.js
    }
  }
}

const weddingTags = (...docs: (Partial<Wedding> | undefined | null)[]) => [
  cacheTags.weddings,
  ...new Set(docs.map((d) => d?.slug).filter((s): s is string => Boolean(s)).map(cacheTags.publicWedding)),
]

export const revalidateWeddingAfterChange: CollectionAfterChangeHook<Wedding> = ({ doc, previousDoc, req }) => {
  expire(req, weddingTags(doc, previousDoc))
  return doc
}

export const revalidateWeddingAfterDelete: CollectionAfterDeleteHook<Wedding> = ({ doc, req }) => {
  expire(req, [...weddingTags(doc), cacheTags.publicTimeline(doc.id)])
  return doc
}

const timelineTags = (...docs: (Partial<WeddingTimeline> | undefined | null)[]) => [
  ...new Set(docs.map((d) => relId(d?.wedding)).filter((id): id is number => id !== null).map(cacheTags.publicTimeline)),
]

export const revalidateTimelineAfterChange: CollectionAfterChangeHook<WeddingTimeline> = ({ doc, previousDoc, req }) => {
  expire(req, timelineTags(doc, previousDoc))
  return doc
}

export const revalidateTimelineAfterDelete: CollectionAfterDeleteHook<WeddingTimeline> = ({ doc, req }) => {
  expire(req, timelineTags(doc))
  return doc
}

/** After-change/delete hooks that expire fixed tags, for public site content (blog, pages, FAQ). */
export const revalidateTags = (...tags: string[]) => ({
  afterChange: [
    ((args) => {
      expire(args.req, tags)
      return args.doc
    }) satisfies CollectionAfterChangeHook,
  ],
  afterDelete: [
    ((args) => {
      expire(args.req, tags)
      return args.doc
    }) satisfies CollectionAfterDeleteHook,
  ],
})
