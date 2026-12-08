import 'server-only'

import config from '@payload-config'
import { cookies, headers } from 'next/headers'
import { getPayload, type Payload } from 'payload'
import { cache } from 'react'

import { appUser, isSuperAdmin, weddingMembershipWhere } from '@/access/workspaceAccess'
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

/** All weddings the user can work on, most recently updated first. */
export const getUserWeddings = cache(async (user: User): Promise<Wedding[]> => {
  const payload = await getPayloadClient()
  const { docs } = await payload.find({
    collection: 'weddings',
    where: isSuperAdmin(user) ? undefined : weddingMembershipWhere(user.id),
    sort: '-updatedAt',
    depth: 0,
    limit: 200,
    overrideAccess: true,
  })
  return docs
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
