import {
  APIError,
  Forbidden,
  type Access,
  type CollectionBeforeValidateHook,
  type FieldAccess,
  type Payload,
  type PayloadRequest,
  type Where,
} from 'payload'

import type { User } from '@/payload-types'
import { relId, relIds } from '@/lib/relation'

/* ------------------------------------------------------------------ */
/* Role helpers                                                        */
/* ------------------------------------------------------------------ */

/**
 * Returns the request user only when it is a real account from the `users`
 * collection. Other auth collections (e.g. MCP API keys used directly against
 * the REST API) must never be treated as a workspace member: their IDs live in
 * a different table and could collide with a real user's ID.
 */
export const appUser = (user: unknown): User | null => {
  if (!user || typeof user !== 'object') return null
  const collection = (user as { collection?: string }).collection
  return collection && collection !== 'users' ? null : (user as User)
}

export const isSuperAdmin = (user: unknown): boolean => appUser(user)?.role === 'super_admin'

export const authenticated: Access = ({ req }) => Boolean(appUser(req.user))

export const superAdminOnly: Access = ({ req: { user } }) => isSuperAdmin(user)

export const superAdminFieldOnly: FieldAccess = ({ req: { user } }) => isSuperAdmin(user)

/* ------------------------------------------------------------------ */
/* Workspace resolution                                                */
/* ------------------------------------------------------------------ */

/** Where clause matching every wedding the user belongs to. */
export const weddingMembershipWhere = (userId: number | string): Where => ({
  or: [
    { owner: { equals: userId } },
    { coupleUsers: { in: [userId] } },
    { teamUsers: { in: [userId] } },
  ],
})

type Membership = { weddingIds: number[]; memberIds: number[] }

/**
 * Resolves all weddings where the user is owner, couple or team member,
 * plus every user who shares one of those weddings. Cached per request.
 */
export async function getWorkspaceMembership(
  payload: Payload,
  user: Pick<User, 'id'>,
  req?: PayloadRequest,
): Promise<Membership> {
  const cacheKey = `workspace:${user.id}`
  const cached = req?.context?.[cacheKey] as Membership | undefined
  if (cached) return cached

  const { docs } = await payload.find({
    collection: 'weddings',
    where: weddingMembershipWhere(user.id),
    depth: 0,
    limit: 1000,
    pagination: false,
    select: { owner: true, coupleUsers: true, teamUsers: true },
    overrideAccess: true,
    req,
  })

  const memberIds = new Set<number>([Number(user.id)])
  for (const w of docs) {
    const owner = relId(w.owner)
    if (owner) memberIds.add(owner)
    relIds(w.coupleUsers).forEach((id) => memberIds.add(id))
    relIds(w.teamUsers).forEach((id) => memberIds.add(id))
  }

  const result: Membership = { weddingIds: docs.map((d) => Number(d.id)), memberIds: [...memberIds] }
  if (req?.context) req.context[cacheKey] = result
  return result
}

export async function getAllowedWeddingIds(
  payload: Payload,
  user: Pick<User, 'id'>,
  req?: PayloadRequest,
): Promise<number[]> {
  return (await getWorkspaceMembership(payload, user, req)).weddingIds
}

/** True when the user may act on the given wedding. */
export async function canAccessWedding(
  payload: Payload,
  user: Pick<User, 'id' | 'role'>,
  weddingId: number | string,
  req?: PayloadRequest,
): Promise<boolean> {
  if (isSuperAdmin(user)) return true
  const ids = await getAllowedWeddingIds(payload, user, req)
  return ids.includes(Number(weddingId))
}

/**
 * Who may invite and remove team members: the owner, the couple, agency
 * planners working on the wedding, and super admins.
 */
export function canManageTeam(
  user: unknown,
  wedding: { owner?: unknown; coupleUsers?: unknown; teamUsers?: unknown } | null | undefined,
): boolean {
  const account = appUser(user)
  if (!account || !wedding) return false
  if (isSuperAdmin(account)) return true
  if (account.role === 'vendor') return false
  if (relId(wedding.owner) === account.id || relIds(wedding.coupleUsers).includes(account.id)) return true
  return account.role === 'agency_planner' && relIds(wedding.teamUsers).includes(account.id)
}

/* ------------------------------------------------------------------ */
/* Child-collection access factory                                     */
/* ------------------------------------------------------------------ */

type WorkspaceAccessOptions = {
  /** Deny vendor users entirely (e.g. budget-items). */
  denyVendors?: boolean
  /** Restrict vendor users to docs where `assignedTo` contains them (tasks). */
  vendorAssignedOnly?: boolean
}

/**
 * Row-level isolation: `{ wedding: { in: allowedWeddingIds } }`.
 * super_admin sees everything; agencies see all their client weddings;
 * couples see only their own wedding.
 */
export const workspaceAccess =
  (options: WorkspaceAccessOptions = {}): Access =>
  async ({ req }) => {
    const { payload } = req
    const user = appUser(req.user)
    if (!user) return false
    if (isSuperAdmin(user)) return true
    if (user.role === 'vendor' && options.denyVendors) return false

    const allowed = await getAllowedWeddingIds(payload, user, req)
    if (allowed.length === 0) return false

    const scope: Where = { wedding: { in: allowed } }
    if (user.role === 'vendor' && options.vendorAssignedOnly) {
      return { and: [scope, { assignedTo: { contains: user.id } }] }
    }
    return scope
  }

/**
 * `create` access cannot return a query in Payload, so it checks the target
 * wedding in `data` (when present). A missing wedding is filled in and
 * re-verified by `assignDefaultWedding`.
 */
export const workspaceCreateAccess =
  (options: WorkspaceAccessOptions = {}): Access =>
  async ({ req, data }) => {
    const { payload } = req
    const user = appUser(req.user)
    if (!user) return false
    if (isSuperAdmin(user)) return true
    if (user.role === 'vendor' && (options.denyVendors || options.vendorAssignedOnly)) return false

    const allowed = await getAllowedWeddingIds(payload, user, req)
    if (allowed.length === 0) return false

    const weddingId = relId(data?.wedding)
    return weddingId === null || allowed.includes(weddingId)
  }

export const workspaceCollectionAccess = (options: WorkspaceAccessOptions = {}) => ({
  read: workspaceAccess(options),
  create: workspaceCreateAccess(options),
  update: workspaceAccess(options),
  delete: workspaceAccess(options),
})

/* ------------------------------------------------------------------ */
/* Hooks                                                               */
/* ------------------------------------------------------------------ */

/**
 * beforeValidate on child collections:
 *  - auto-populates `data.wedding` when the user belongs to exactly one wedding
 *  - rejects writes that point a document at a wedding outside the user's workspace
 */
export const assignDefaultWedding: CollectionBeforeValidateHook = async ({
  data,
  req,
  operation,
  originalDoc,
}) => {
  const { payload } = req
  const user = appUser(req.user)
  if (!data || !user) return data // public/system writes use overrideAccess and set wedding explicitly

  const allowed = isSuperAdmin(user) ? null : await getAllowedWeddingIds(payload, user, req)

  if (operation === 'create' && relId(data.wedding) === null && allowed?.length === 1) {
    data.wedding = allowed[0]
  }

  const target = relId(data.wedding) ?? relId(originalDoc?.wedding)
  if (allowed && target !== null && !allowed.includes(target)) {
    throw new Forbidden(req.t)
  }
  if (operation === 'create' && target === null && !isSuperAdmin(user) && (allowed?.length ?? 0) > 1) {
    throw new APIError('Please choose which wedding this belongs to.', 400, undefined, true)
  }

  return data
}

/** Limit relationship pickers to documents in the same wedding. */
export const sameWeddingFilter = ({ data }: { data?: Record<string, unknown> }) => {
  const weddingId = relId(data?.wedding)
  return weddingId ? ({ wedding: { equals: weddingId } } as Where) : true
}
