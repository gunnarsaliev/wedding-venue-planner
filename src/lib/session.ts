import 'server-only'

import config from '@payload-config'
import { unstable_cache } from 'next/cache'
import { cookies, headers } from 'next/headers'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { appUser, isSuperAdmin, weddingMembershipWhere } from '@/access/workspaceAccess'
import { cacheTags } from '@/lib/cache/tags'
import type { User, Wedding } from '@/payload-types'

export const ACTIVE_WEDDING_COOKIE = 'vv-active-wedding'

export const getPayloadClient = cache(async (): Promise<Payload> => getPayload({ config }))

/** The signed-in Payload user (from the auth cookie), or null. */
export const getCurrentUser = cache(async (): Promise<User | null> => {
  const payload = await getPayloadClient()
  try {
    const { user } = await payload.auth({ headers: await headers() })
    return appUser(user)
  } catch {
    return null
  }
})

/**
 * All weddings the user can work on, most recently updated first.
 * Read by the root layout on every request, so it is cached across requests
 * (keyed by user + admin flag) and expired whenever any wedding changes.
 */
export const getUserWeddings = cache(async (user: User): Promise<Wedding[]> => {
  const superAdmin = isSuperAdmin(user)
  return unstable_cache(
    async () => {
      const payload = await getPayloadClient()
      const { docs } = await payload.find({
        collection: 'weddings',
        where: superAdmin ? undefined : weddingMembershipWhere(user.id),
        sort: '-updatedAt',
        depth: 0,
        limit: 200,
        pagination: false,
        overrideAccess: true,
      })
      return docs
    },
    ['user-weddings', String(user.id), superAdmin ? 'all' : 'member'],
    { tags: [cacheTags.weddings], revalidate: 300 },
  )()
})

/**
 * Resolves the active wedding: an explicit id (if the user may access it),
 * then the remembered cookie, then the most recent wedding.
 */
export async function resolveActiveWedding(
  user: User,
  requestedId?: number | string | null,
): Promise<Wedding | null> {
  const weddings = await getUserWeddings(user)
  const pick = (id: unknown) => weddings.find((w) => String(w.id) === String(id))

  if (requestedId != null && requestedId !== '') {
    const match = pick(requestedId)
    if (match) return match
    if (isSuperAdmin(user)) {
      const payload = await getPayloadClient()
      try {
        return await payload.findByID({ collection: 'weddings', id: requestedId, depth: 0, overrideAccess: true })
      } catch {
        return null
      }
    }
  }

  const remembered = (await cookies()).get(ACTIVE_WEDDING_COOKIE)?.value
  return pick(remembered) ?? weddings[0] ?? null
}
