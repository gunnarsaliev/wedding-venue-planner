import { describe, expect, it } from 'vitest'

import { giftProgress, reservationProblem } from '@/lib/gifts/logic'

describe('giftProgress', () => {
  it('counts reserved and purchased units for items', () => {
    const p = giftProgress({ kind: 'item', quantity: 6 }, [{ quantity: 2, status: 'reserved' }, { quantity: 1, status: 'purchased' }])
    expect(p).toMatchObject({ wanted: 6, taken: 3, purchased: 1, remaining: 3, percent: 50, complete: false })
  })

  it('treats a missing quantity as one unit', () => {
    expect(giftProgress({ kind: 'item' }, [{}])).toMatchObject({ wanted: 1, taken: 1, remaining: 0, complete: true })
  })

  it('sums pledges toward a fund goal', () => {
    const p = giftProgress({ kind: 'fund', goal: 1000 }, [{ amount: 250 }, { amount: 900 }])
    expect(p).toMatchObject({ taken: 1150, remaining: 0, percent: 100, complete: true })
  })

  it('handles open-ended funds', () => {
    const p = giftProgress({ kind: 'fund', goal: 0 }, [{ amount: 50 }])
    expect(p.remaining).toBe(Number.POSITIVE_INFINITY)
    expect(p.complete).toBe(false)
  })
})

describe('reservationProblem', () => {
  it('blocks reserving more than is left', () => {
    expect(reservationProblem({ kind: 'item', quantity: 2 }, [{ quantity: 1 }], { quantity: 2 })).toBe('tooMany')
    expect(reservationProblem({ kind: 'item', quantity: 2 }, [{ quantity: 2 }], { quantity: 1 })).toBe('unavailable')
    expect(reservationProblem({ kind: 'item', quantity: 2 }, [{ quantity: 1 }], { quantity: 1 })).toBeNull()
  })

  it('rejects hidden gifts and invalid pledges', () => {
    expect(reservationProblem({ kind: 'item', hidden: true }, [], { quantity: 1 })).toBe('unavailable')
    expect(reservationProblem({ kind: 'fund', goal: 100 }, [], { amount: 0 })).toBe('badAmount')
    expect(reservationProblem({ kind: 'fund', goal: 100 }, [{ amount: 100 }], { amount: 20 })).toBeNull()
  })
})
