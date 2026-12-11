import { describe, expect, it } from 'vitest'

import { canManageTeam } from '@/access/workspaceAccess'
import { acceptProblem, inviteStatus, newOutsiders, weddingPeople } from '@/lib/team/logic'

const wedding = { owner: 1, coupleUsers: [1, 2], teamUsers: [3, 4, 2] }

describe('inviteStatus', () => {
  const now = new Date('2026-12-11T12:00:00Z')
  it('is pending until it expires', () => {
    expect(inviteStatus({ expiresAt: '2026-12-11T12:00:01Z' }, now)).toBe('pending')
    expect(inviteStatus({ expiresAt: '2026-12-11T12:00:00Z' }, now)).toBe('expired')
  })
  it('stays accepted after its expiry date', () => {
    expect(inviteStatus({ expiresAt: '2026-01-01T00:00:00Z', acceptedAt: '2025-12-30T00:00:00Z' }, now)).toBe('accepted')
  })
})

describe('acceptProblem', () => {
  it('only accepts the invited email, ignoring case', () => {
    expect(acceptProblem({ email: 'maria@x.bg', role: 'coordinator' }, { email: 'Maria@X.bg', role: 'coordinator' })).toBeNull()
    expect(acceptProblem({ email: 'maria@x.bg', role: 'coordinator' }, { email: 'ivan@x.bg', role: 'coordinator' })).toBe('wrongEmail')
  })
  it('refuses a vendor invite for an account that would also see the budget', () => {
    for (const role of ['couple', 'coordinator', 'agency_planner', 'super_admin'] as const) {
      expect(acceptProblem({ email: 'a@x.bg', role: 'vendor' }, { email: 'a@x.bg', role })).toBe('accessTooBroad')
    }
    expect(acceptProblem({ email: 'a@x.bg', role: 'vendor' }, { email: 'a@x.bg', role: 'vendor' })).toBeNull()
  })
  it('lets a vendor account accept a coordinator invite (it keeps vendor access)', () => {
    expect(acceptProblem({ email: 'a@x.bg', role: 'coordinator' }, { email: 'a@x.bg', role: 'vendor' })).toBeNull()
  })
})

describe('weddingPeople', () => {
  it('lists everyone once, with their strongest link to the wedding', () => {
    expect(weddingPeople(wedding)).toEqual([
      { id: 1, relation: 'owner' },
      { id: 2, relation: 'couple' },
      { id: 3, relation: 'team' },
      { id: 4, relation: 'team' },
    ])
  })
  it('accepts populated and missing relationships', () => {
    expect(weddingPeople({ owner: { id: 9 }, coupleUsers: null })).toEqual([{ id: 9, relation: 'owner' }])
  })
})

describe('canManageTeam', () => {
  it('allows the owner, the couple, planners on the wedding and super admins', () => {
    expect(canManageTeam({ id: 1, role: 'couple' }, wedding)).toBe(true)
    expect(canManageTeam({ id: 2, role: 'couple' }, wedding)).toBe(true)
    expect(canManageTeam({ id: 3, role: 'agency_planner' }, wedding)).toBe(true)
    expect(canManageTeam({ id: 99, role: 'super_admin' }, wedding)).toBe(true)
  })
  it('denies coordinators, vendors, outsiders and signed-out visitors', () => {
    expect(canManageTeam({ id: 3, role: 'coordinator' }, wedding)).toBe(false)
    expect(canManageTeam({ id: 2, role: 'vendor' }, wedding)).toBe(false)
    expect(canManageTeam({ id: 4, role: 'couple' }, wedding)).toBe(false)
    expect(canManageTeam({ id: 50, role: 'agency_planner' }, wedding)).toBe(false)
    expect(canManageTeam(null, wedding)).toBe(false)
    expect(canManageTeam({ id: 1, role: 'couple' }, undefined)).toBe(false)
  })
})

describe('newOutsiders', () => {
  it('flags newly assigned people who are not on the wedding', () => {
    expect(newOutsiders([2, 50], [], wedding)).toEqual([50])
    expect(newOutsiders([1, 2, 3, 4], [], wedding)).toEqual([])
  })
  it('ignores people who were already assigned', () => {
    expect(newOutsiders([50, 3], [50], wedding)).toEqual([])
  })
})
