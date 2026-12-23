import 'server-only'

import { createHash, randomBytes } from 'crypto'
import { commitTransaction, createLocalReq, initTransaction, killTransaction, type Payload, type PayloadRequest, type Where } from 'payload'

import { relId, relIds } from '@/lib/relation'
import type { TeamInvite, User } from '@/payload-types'

import { acceptProblem, INVITE_DAYS, inviteStatus, weddingPeople, type InviteRole, type PersonRelation } from './logic'

/*
 * Invites are closed to everyone but super admins, so everything here uses
 * overrideAccess. Callers must first check who is asking (`canManageTeam` for
 * managing, possession of the link for joining).
 */

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

const newToken = () => {
  const token = randomBytes(32).toString('base64url')
  return {
    token,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000).toISOString(),
  }
}

/** Runs `fn` in one database transaction: everything is saved, or nothing. */
async function transaction<T>(payload: Payload, fn: (req: PayloadRequest) => Promise<T>): Promise<T> {
  const req = await createLocalReq({}, payload)
  const started = await initTransaction(req)
  try {
    const result = await fn(req)
    if (started) await commitTransaction(req)
    return result
  } catch (error) {
    if (started) await killTransaction(req)
    throw error
  }
}

/* ---------------- Managing invites ---------------- */

/** Creates an invite and returns its secret token (shown once). Replaces any open invite for the same email. */
export async function createInvite(
  payload: Payload,
  { weddingId, name, email, role, invitedBy }: { weddingId: number; name: string; email: string; role: InviteRole; invitedBy: number },
): Promise<string> {
  const { token, ...secret } = newToken()
  const address = email.trim().toLowerCase()
  await transaction(payload, async (req) => {
    await payload.delete({
      collection: 'team-invites',
      where: { and: [{ wedding: { equals: weddingId } }, { email: { equals: address } }, { acceptedAt: { exists: false } }] },
      overrideAccess: true,
      req,
    })
    await payload.create({
      collection: 'team-invites',
      data: { wedding: weddingId, name, email: address, role, invitedBy, ...secret },
      overrideAccess: true,
      req,
    })
  })
  return token
}

const openInvite = (weddingId: number, inviteId: number): Where => ({
  and: [{ id: { equals: inviteId } }, { wedding: { equals: weddingId } }, { acceptedAt: { exists: false } }],
})

/** A fresh link for an open invite; the previous link stops working. Null when there is no such invite. */
/** A fresh link for an open invite: its token plus who it's for, or null when it's gone. */
export async function renewInvite(
  payload: Payload,
  weddingId: number,
  inviteId: number,
): Promise<{ token: string; name: string; email: string; role: InviteRole } | null> {
  const { token, ...secret } = newToken()
  const { docs } = await payload.update({ collection: 'team-invites', where: openInvite(weddingId, inviteId), data: secret, overrideAccess: true })
  const invite = docs[0]
  return invite ? { token, name: invite.name, email: invite.email, role: invite.role } : null
}

export async function cancelInvite(payload: Payload, weddingId: number, inviteId: number): Promise<boolean> {
  const { docs } = await payload.delete({ collection: 'team-invites', where: openInvite(weddingId, inviteId), overrideAccess: true })
  return docs.length > 0
}

/* ---------------- The team ---------------- */

export type TeamPerson = { id: number; name: string; email: string; role: User['role']; relation: PersonRelation }
export type InviteView = { id: number; name: string; email: string; role: InviteRole; expiresAt: string; expired: boolean }

/** People on the wedding, in display order. `email` is only for the Team page. */
export async function loadPeople(payload: Payload, wedding: Parameters<typeof weddingPeople>[0]): Promise<TeamPerson[]> {
  const people = weddingPeople(wedding)
  const { docs } = await payload.find({
    collection: 'users',
    where: { id: { in: people.map((p) => p.id) } },
    depth: 0,
    limit: 500,
    pagination: false,
    select: { name: true, email: true, role: true },
    overrideAccess: true,
  })
  const byId = new Map(docs.map((u) => [u.id, u]))
  return people.flatMap(({ id, relation }) => {
    const u = byId.get(id)
    return u ? [{ id, relation, name: u.name, email: u.email, role: u.role }] : []
  })
}

export async function loadOpenInvites(payload: Payload, weddingId: number): Promise<InviteView[]> {
  const { docs } = await payload.find({
    collection: 'team-invites',
    where: { and: [{ wedding: { equals: weddingId } }, { acceptedAt: { exists: false } }] },
    sort: '-createdAt',
    depth: 0,
    limit: 200,
    pagination: false,
    overrideAccess: true,
  })
  return docs.map((i) => ({ id: i.id, name: i.name, email: i.email, role: i.role, expiresAt: i.expiresAt, expired: inviteStatus(i) === 'expired' }))
}

/**
 * Takes a team member off the wedding and off its tasks. The owner and the
 * couple can't be removed this way; returns false when nobody was removed.
 */
export async function removeMember(payload: Payload, weddingId: number, userId: number): Promise<boolean> {
  return transaction(payload, async (req) => {
    const wedding = await payload.findByID({ collection: 'weddings', id: weddingId, depth: 0, overrideAccess: true, req })
    if (weddingPeople(wedding).find((p) => p.id === userId)?.relation !== 'team') return false
    await payload.update({
      collection: 'weddings',
      id: weddingId,
      data: { teamUsers: relIds(wedding.teamUsers).filter((id) => id !== userId) },
      overrideAccess: true,
      req,
    })
    const { docs } = await payload.find({
      collection: 'tasks',
      where: { and: [{ wedding: { equals: weddingId } }, { assignedTo: { in: [userId] } }] },
      depth: 0,
      limit: 5000,
      pagination: false,
      select: { assignedTo: true },
      overrideAccess: true,
      req,
    })
    for (const task of docs) {
      await payload.update({
        collection: 'tasks',
        id: task.id,
        data: { assignedTo: relIds(task.assignedTo).filter((id) => id !== userId) },
        depth: 0,
        overrideAccess: true,
        req,
      })
    }
    return true
  })
}

/* ---------------- Joining ---------------- */

export async function findInvite(payload: Payload, token: string, req?: PayloadRequest): Promise<TeamInvite | null> {
  if (!/^[\w-]{43}$/.test(token)) return null
  const { docs } = await payload.find({
    collection: 'team-invites',
    where: { tokenHash: { equals: hashToken(token) } },
    limit: 1,
    depth: 0,
    overrideAccess: true,
    req,
  })
  return docs[0] ?? null
}

export async function accountExists(payload: Payload, email: string): Promise<boolean> {
  const { totalDocs } = await payload.count({ collection: 'users', where: { email: { equals: email } }, overrideAccess: true })
  return totalDocs > 0
}

export type JoinError = 'invalid' | 'expired' | 'accepted' | 'wrongEmail' | 'accessTooBroad' | 'hasAccount'

/**
 * Accepts an invite, either for the signed-in user or by creating the invited
 * person's account. One transaction, so a failure never leaves a half-joined
 * account or a used-up link.
 */
export async function acceptInvite(
  payload: Payload,
  token: string,
  as: { user: User } | { name: string; password: string },
): Promise<{ ok: true; weddingId: number; email: string } | { ok: false; error: JoinError }> {
  return transaction(payload, async (req) => {
    const invite = await findInvite(payload, token, req)
    if (!invite) return { ok: false, error: 'invalid' }
    const status = inviteStatus(invite)
    if (status !== 'pending') return { ok: false, error: status }

    let userId: number
    if ('user' in as) {
      const problem = acceptProblem(invite, as.user)
      if (problem) return { ok: false, error: problem }
      userId = as.user.id
    } else {
      if (await accountExists(payload, invite.email)) return { ok: false, error: 'hasAccount' }
      const created = await payload.create({
        collection: 'users',
        data: { name: as.name, email: invite.email, password: as.password, role: invite.role },
        overrideAccess: true,
        req,
      })
      userId = created.id
    }

    const weddingId = relId(invite.wedding)!
    const wedding = await payload.findByID({ collection: 'weddings', id: weddingId, depth: 0, overrideAccess: true, req })
    if (!weddingPeople(wedding).some((p) => p.id === userId)) {
      const field = invite.role === 'couple' ? 'coupleUsers' : 'teamUsers'
      await payload.update({
        collection: 'weddings',
        id: weddingId,
        data: { [field]: [...relIds(wedding[field]), userId] },
        overrideAccess: true,
        req,
      })
    }
    await payload.update({
      collection: 'team-invites',
      id: invite.id,
      data: { acceptedAt: new Date().toISOString(), acceptedBy: userId },
      overrideAccess: true,
      req,
    })
    return { ok: true, weddingId, email: invite.email }
  })
}
