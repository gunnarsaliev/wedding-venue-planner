import { describe, expect, it } from 'vitest'

import { autoArrange, checkSeating, extraTablesNeeded, type SeatGuest, type SeatRule, type SeatTable } from '@/lib/seating/arrange'

const g = (id: number, extra: Partial<SeatGuest> = {}): SeatGuest => ({ id, name: `Guest ${id}`, rsvp: 'Attending', type: 'Adult', ...extra })
const tables: SeatTable[] = [
  { id: 1, name: 'Table 1', seats: 4 },
  { id: 2, name: 'Table 2', seats: 4 },
]

describe('autoArrange', () => {
  it('keeps a family together at one table', () => {
    const guests = [g(1, { group: 'Petrov' }), g(2, { group: 'petrov ' }), g(3, { group: 'Petrov' }), g(4), g(5)]
    const { assignments, unseated } = autoArrange({ guests, tables, rules: [] })
    expect(unseated).toEqual([])
    expect(new Set([assignments[1], assignments[2], assignments[3]]).size).toBe(1)
  })

  it('never seats an apart pair together', () => {
    const guests = [g(1), g(2)]
    const rules: SeatRule[] = [{ a: 1, b: 2, type: 'apart' }]
    const { assignments } = autoArrange({ guests, tables, rules })
    expect(assignments[1]).not.toBeNull()
    expect(assignments[1]).not.toBe(assignments[2])
  })

  it('treats together rules like one party', () => {
    const guests = [g(1, { group: 'A' }), g(2, { group: 'B' }), g(3), g(4), g(5)]
    const { assignments } = autoArrange({ guests, tables, rules: [{ a: 1, b: 2, type: 'together' }] })
    expect(assignments[1]).toBe(assignments[2])
  })

  it('skips declined guests and gives infants no seat', () => {
    const guests = [g(1, { rsvp: 'Declined' }), g(2, { group: 'F' }), g(3, { group: 'F' }), g(4, { group: 'F' }), g(5, { group: 'F' }), g(6, { group: 'F', type: 'Infant' })]
    const { assignments, unseated } = autoArrange({ guests, tables: [tables[0]], rules: [] })
    expect(assignments[1]).toBeNull()
    expect(unseated).toEqual([])
    expect(assignments[6]).toBe(1)
  })

  it('splits a party that fits no table and reports who could not be seated', () => {
    const guests = Array.from({ length: 10 }, (_, i) => g(i + 1, { group: 'Big' }))
    const { assignments, unseated, splitParties } = autoArrange({ guests, tables, rules: [] })
    expect(splitParties).toHaveLength(1)
    expect(Object.values(assignments).filter((t) => t != null)).toHaveLength(8)
    expect(unseated).toHaveLength(2)
  })

  it('fill mode keeps existing seats and joins party members already seated', () => {
    const guests = [g(1, { group: 'X' }), g(2, { group: 'X' }), g(3)]
    const { assignments } = autoArrange({ guests, tables, rules: [], assignments: { 1: 2, 3: 1 }, mode: 'fill' })
    expect(assignments[1]).toBe(2)
    expect(assignments[3]).toBe(1)
    expect(assignments[2]).toBe(2)
  })

  it('prefers tables holding the same side', () => {
    const guests = [g(1, { side: "Bride's Side" }), g(2, { side: "Groom's Side" }), g(3, { side: "Bride's Side" })]
    const { assignments } = autoArrange({ guests, tables, rules: [], assignments: { 1: 1, 2: 2 }, mode: 'fill' })
    expect(assignments[3]).toBe(1)
  })
})

describe('checkSeating', () => {
  it('reports over-capacity tables and broken rules', () => {
    const guests = [g(1), g(2), g(3), g(4), g(5), g(6)]
    const issues = checkSeating({
      guests,
      tables,
      rules: [
        { a: 1, b: 2, type: 'apart' },
        { a: 5, b: 6, type: 'together' },
      ],
      assignments: { 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 2 },
    })
    expect(issues).toEqual(
      expect.arrayContaining([
        { kind: 'overCapacity', tableId: 1, used: 5, seats: 4 },
        { kind: 'apart', tableId: 1, a: 1, b: 2 },
        { kind: 'together', a: 5, b: 6 },
      ]),
    )
  })
})

/* ---------- Children ---------- */

const T = (id: number, seats: number, x = 0, y = 0): SeatTable => ({ id, name: `Table ${id}`, seats, x, y })
const kid = (id: number, group: string | null, extra: Partial<SeatGuest> = {}) => g(id, { group, type: 'Child', ...extra })

/** Children and infants sitting at a table without an adult of their own group (at any table). */
const aloneMinors = (guests: SeatGuest[], assignments: Record<number, number | null | undefined>) =>
  guests.filter((m) => m.type !== 'Adult' && assignments[m.id] != null && !guests.some((a) => a.type === 'Adult' && a.group === m.group && assignments[a.id] === assignments[m.id]))

describe('children with their family', () => {
  it('splits a big family with an adult beside every child', () => {
    // Children are listed first, so seating people one by one would strand them
    const guests = [kid(1, 'F'), kid(2, 'F'), kid(3, 'F'), g(4, { group: 'F', type: 'Infant' }), g(5, { group: 'F' }), g(6, { group: 'F' }), g(7, { group: 'F' })]
    const { assignments, unseated } = autoArrange({ guests, tables: [T(1, 3), T(2, 3)], rules: [] })
    expect(unseated).toEqual([])
    expect(aloneMinors(guests, assignments)).toEqual([])
  })

  it('seats families with children near each other', () => {
    const guests = [
      ...[g(1, { group: 'A' }), g(2, { group: 'A' }), kid(3, 'A'), kid(4, 'A')],
      ...[g(5, { group: 'B' }), g(6, { group: 'B' }), g(7, { group: 'B' }), g(8, { group: 'B' })],
      ...[g(9, { group: 'C' }), g(10, { group: 'C' }), g(11, { group: 'C' }), g(12, { group: 'C' })],
      ...[g(13, { group: 'D' }), g(14, { group: 'D' }), kid(15, 'D'), kid(16, 'D')],
    ]
    const { assignments } = autoArrange({ guests, tables: [T(1, 8), T(2, 8)], rules: [] })
    expect(assignments[3]).toBe(assignments[15])
  })

  it('puts side before sitting near other children', () => {
    const bride = { side: "Bride's Side" }
    const groom = { side: "Groom's Side" }
    const guests = [
      ...[g(1, { group: 'A', ...bride }), kid(2, 'A', bride), g(3, { group: 'B', ...bride }), g(4, { group: 'B', ...bride })],
      ...[g(5, { group: 'C', ...groom }), kid(6, 'C', groom), g(7, { group: 'D', ...groom }), g(8, { group: 'D', ...groom })],
    ]
    const { assignments } = autoArrange({ guests, tables: [T(1, 4), T(2, 4)], rules: [] })
    expect(assignments[1]).toBe(assignments[3])
    expect(assignments[5]).toBe(assignments[7])
  })

  it('reports children who have no group', () => {
    const guests = [g(1, { group: 'A' }), kid(2, null), kid(3, 'A')]
    expect(autoArrange({ guests, tables, rules: [] }).ungroupedChildren).toBe(1)
  })
})

describe("kids' table", () => {
  const families = (n: number) =>
    Array.from({ length: n }, (_, i) => {
      const f = `Family ${i + 1}`
      return [g(i * 10 + 1, { group: f }), g(i * 10 + 2, { group: f }), kid(i * 10 + 3, f), kid(i * 10 + 4, f), g(i * 10 + 5, { group: f, type: 'Infant' })]
    }).flat()

  it('holds only children, and infants stay with their family', () => {
    const guests = families(4)
    const res = autoArrange({ guests, tables: [T(1, 8), T(2, 8), T(3, 8)], rules: [], children: 'kidsTable' })
    expect(res.unseated).toEqual([])
    expect(res.kidsTables).toHaveLength(1)
    const at = guests.filter((x) => res.assignments[x.id] === res.kidsTables[0])
    expect(at).toHaveLength(8)
    expect(at.every((x) => x.type === 'Child')).toBe(true)
    expect(aloneMinors(guests, res.assignments).every((x) => x.type === 'Child')).toBe(true)
  })

  it('shares children evenly between tables and keeps siblings together', () => {
    const guests = families(5)
    const res = autoArrange({ guests, tables: [T(1, 8), T(2, 8), T(3, 8), T(4, 8)], rules: [], children: 'kidsTable' })
    expect(res.kidsTables).toHaveLength(2)
    for (const t of res.kidsTables) expect(guests.filter((x) => res.assignments[x.id] === t).length).toBeGreaterThanOrEqual(3)
    for (let i = 0; i < 5; i++) expect(res.assignments[i * 10 + 3]).toBe(res.assignments[i * 10 + 4])
  })

  it('seats parents at the tables closest to their children', () => {
    const parents = [g(1, { group: 'A' }), g(2, { group: 'A' }), kid(3, 'A'), kid(4, 'A'), kid(5, 'A')]
    const others = [g(11, { group: 'Z' }), g(12, { group: 'Z' })]
    // The kids' table is the snug one at x=0; table 3 is next to it and table 2 is across the room
    const res = autoArrange({ guests: [...others, ...parents], tables: [T(1, 3, 0), T(2, 4, 1500), T(3, 4, 300)], rules: [], children: 'kidsTable' })
    expect(res.kidsTables).toEqual([1])
    expect(res.assignments[1]).toBe(3)
    expect(res.assignments[2]).toBe(3)
  })

  it('is skipped with fewer than three children', () => {
    const guests = families(1)
    const res = autoArrange({ guests, tables: [T(1, 8), T(2, 8)], rules: [], children: 'kidsTable' })
    expect(res.kidsTableSkipped).toBe('tooFew')
    expect(res.kidsTables).toEqual([])
    expect(aloneMinors(guests, res.assignments)).toEqual([])
  })

  it('falls back to families when no table is free, rather than leaving adults out', () => {
    const guests = families(2)
    const res = autoArrange({ guests, tables: [T(1, 8)], rules: [], children: 'kidsTable' })
    expect(res.kidsTableSkipped).toBe('noRoom')
    expect(res.unseated).toEqual([])
    expect(aloneMinors(guests, res.assignments)).toEqual([])
  })

  it('respects a rule that ties a child to an adult', () => {
    const guests = families(4)
    const res = autoArrange({ guests, tables: [T(1, 8), T(2, 8), T(3, 8)], rules: [{ a: 1, b: 3, type: 'together' }], children: 'kidsTable' })
    expect(res.assignments[3]).toBe(res.assignments[1])
    expect(res.kidsTables).not.toContain(res.assignments[3])
  })

  it('fill mode reuses an existing kids\u2019 table and moves nobody', () => {
    const guests = [...families(2), g(50), kid(51, 'New'), g(52, { group: 'New' })]
    const before = { 3: 1, 4: 1, 13: 1, 1: 2 }
    const res = autoArrange({ guests, tables: [T(1, 8), T(2, 8), T(3, 8)], rules: [], assignments: before, mode: 'fill', children: 'kidsTable' })
    expect(res.assignments).toMatchObject(before)
    expect(res.kidsTables).toEqual([1])
    expect(res.assignments[51]).toBe(1)
    expect(guests.filter((x) => res.assignments[x.id] === 1).every((x) => x.type === 'Child')).toBe(true)
  })

  it('works out how many tables to add', () => {
    const guests = families(4) // 8 adults + 8 children, 16 seats
    const input = { guests, rules: [], newTableSeats: 8, max: 30 }
    expect(extraTablesNeeded({ ...input, tables: [], children: 'kidsTable' })).toBe(2)
    expect(extraTablesNeeded({ ...input, tables: [T(1, 12), T(2, 4)], children: 'kidsTable' })).toBe(1)
    expect(extraTablesNeeded({ ...input, tables: [T(1, 8), T(2, 8)], children: 'family' })).toBe(0)
    expect(extraTablesNeeded({ ...input, guests: families(1), tables: [T(1, 8)], children: 'kidsTable' })).toBe(0)
  })
})

describe('any guest list', () => {
  // Small deterministic generator, so a failure can be reproduced from its seed
  const random = (seed: number) => () => {
    seed = (seed * 1103515245 + 12345) % 2147483648
    return seed / 2147483648
  }
  const pick = <V,>(r: () => number, xs: V[]) => xs[Math.floor(r() * xs.length)]
  const wedding = (seed: number, size: number, tableCount: number) => {
    const r = random(seed)
    const guests = Array.from({ length: size }, (_, i) =>
      g(i + 1, {
        type: pick(r, ['Adult', 'Adult', 'Adult', 'Child', 'Infant']),
        group: r() < 0.2 ? null : `F${Math.floor((r() * size) / 4)}`,
        side: pick(r, ["Bride's Side", "Groom's Side", 'Mutual', null]),
        rsvp: pick(r, ['Attending', 'Attending', 'Pending', 'Declined']),
      }),
    )
    const tbls = Array.from({ length: tableCount }, (_, i) => T(i + 1, pick(r, [4, 6, 8, 12]), Math.floor(r() * 1600), Math.floor(r() * 1000)))
    const rules = Array.from({ length: Math.floor(size / 8) }, (): SeatRule => ({ a: 1 + Math.floor(r() * size), b: 1 + Math.floor(r() * size), type: pick(r, ['together', 'apart', 'apart']) })).filter((x) => x.a !== x.b)
    const assignments = Object.fromEntries(guests.filter(() => r() < 0.15).map((x) => [x.id, 1 + Math.floor(r() * tableCount)]))
    return { guests, tables: tbls, rules, assignments }
  }

  it('never overfills a table, seats an apart pair together or moves seated guests', () => {
    for (let seed = 1; seed <= 150; seed++) {
      const w = wedding(seed, 10 + (seed % 50), 2 + (seed % 9))
      for (const children of ['family', 'kidsTable'] as const) {
        const all = autoArrange({ ...w, mode: 'all', children })
        const hard = checkSeating({ ...w, assignments: all.assignments }).filter((i) => i.kind === 'overCapacity' || i.kind === 'apart')
        expect(hard, `seed ${seed} ${children}`).toEqual([])
        expect(w.guests.filter((x) => x.rsvp === 'Declined' && all.assignments[x.id] != null)).toEqual([])
        expect(w.guests.filter((x) => x.rsvp !== 'Declined' && all.assignments[x.id] == null).map((x) => x.id)).toEqual(all.unseated)

        // Fill: earlier seats stay, and only problems that were already there remain
        const before = checkSeating(w).filter((i) => i.kind === 'apart' || i.kind === 'overCapacity')
        const fill = autoArrange({ ...w, mode: 'fill', children })
        for (const x of w.guests) if (x.rsvp !== 'Declined' && w.assignments[x.id]) expect(fill.assignments[x.id]).toBe(w.assignments[x.id])
        const after = checkSeating({ ...w, assignments: fill.assignments }).filter((i) => i.kind === 'apart' || i.kind === 'overCapacity')
        expect(after, `fill seed ${seed} ${children}`).toEqual(before)
      }
    }
  })

  it('gives the same plan for the same input', () => {
    const w = wedding(7, 80, 14)
    expect(autoArrange({ ...w, mode: 'all' })).toEqual(autoArrange({ ...w, mode: 'all' }))
  })

  it('handles 300 guests at 40 tables quickly', () => {
    const w = wedding(11, 300, 40)
    const start = performance.now()
    autoArrange({ ...w, mode: 'all', children: 'kidsTable' })
    expect(performance.now() - start).toBeLessThan(1000)
  })
})

describe('checkSeating for children', () => {
  const guests = [g(1, { group: 'F' }), kid(2, 'F'), g(3, { group: 'F', type: 'Infant' }), kid(4, 'G'), g(5, { group: 'G' }), kid(6, null), g(7)]
  const check = (assignments: Record<number, number | null>) => checkSeating({ guests, tables, rules: [], assignments }).filter((i) => i.kind === 'childAlone')

  it('flags a child seated away from every adult in their family', () => {
    expect(check({ 1: 1, 2: 2, 7: 2 })).toEqual([{ kind: 'childAlone', tableId: 2, guest: 2 }])
  })

  it('stays quiet while the family is not seated yet, or when the family is unknown', () => {
    expect(check({ 2: 2, 7: 2 })).toEqual([])
    expect(check({ 6: 2, 7: 2 })).toEqual([])
  })

  it('allows a kids\u2019 table for children but not for infants', () => {
    expect(check({ 1: 1, 5: 1, 2: 2, 4: 2 })).toEqual([])
    expect(check({ 1: 1, 5: 1, 2: 2, 4: 2, 3: 2 })).toEqual([{ kind: 'childAlone', tableId: 2, guest: 3 }])
  })
})
