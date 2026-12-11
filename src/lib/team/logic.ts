/** Pure team rules, shared by the server, the collections and the UI. */
import type { User, Wedding } from '@/payload-types'

import { relId, relIds } from '../relation'

/** `couple` invites come from onboarding (the partner); the Team page offers the other two. */
export const INVITE_ROLES = ['couple', 'coordinator', 'vendor'] as const
export type InviteRole = (typeof INVITE_ROLES)[number]
export const TEAM_PAGE_ROLES = ['coordinator', 'vendor'] as const satisfies readonly InviteRole[]

export const INVITE_DAYS = 14

/** The wedding fields that decide who is on it (IDs or populated users). */
export type WeddingMembers = { owner?: unknown; coupleUsers?: unknown; teamUsers?: unknown } | Pick<Wedding, 'owner' | 'coupleUsers' | 'teamUsers'>

export type PersonRelation = 'owner' | 'couple' | 'team'

export function inviteStatus(
  invite: { expiresAt: string; acceptedAt?: string | null },
  now = new Date(),
): 'pending' | 'expired' | 'accepted' {
  if (invite.acceptedAt) return 'accepted'
  return new Date(invite.expiresAt).getTime() > now.getTime() ? 'pending' : 'expired'
}

/**
 * Why this account can't accept the invite, or null when it can.
 * Access follows the account's own role, so a vendor invite on any other kind
 * of account would silently open the budget and the whole checklist to it.
 */
export function acceptProblem(
  invite: { email: string; role: InviteRole },
  user: Pick<User, 'email' | 'role'>,
): 'wrongEmail' | 'accessTooBroad' | null {
  if (invite.email.trim().toLowerCase() !== user.email.trim().toLowerCase()) return 'wrongEmail'
  if (invite.role === 'vendor' && user.role !== 'vendor') return 'accessTooBroad'
  return null
}

/** Everyone on the wedding, once each: owner first, then the couple, then the team. */
export function weddingPeople(wedding: WeddingMembers): { id: number; relation: PersonRelation }[] {
  const people = new Map<number, PersonRelation>()
  const add = (id: number | null, relation: PersonRelation) => {
    if (id !== null && !people.has(id)) people.set(id, relation)
  }
  add(relId(wedding.owner), 'owner')
  relIds(wedding.coupleUsers).forEach((id) => add(id, 'couple'))
  relIds(wedding.teamUsers).forEach((id) => add(id, 'team'))
  return [...people].map(([id, relation]) => ({ id, relation }))
}

/** Newly assigned user ids that don't belong to the wedding. */
export function newOutsiders(assigned: number[], previous: number[], wedding: WeddingMembers): number[] {
  const known = new Set([...previous, ...weddingPeople(wedding).map((p) => p.id)])
  return assigned.filter((id) => !known.has(id))
}

/** "Elena Petrova" → "EP" */
export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => [...part][0])
    .filter((_, i, all) => i === 0 || i === all.length - 1)
    .join('')
    .toUpperCase()
