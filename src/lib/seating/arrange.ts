/**
 * Seating logic shared by the planner UI, server actions and Eve's tools.
 * Pure functions: no I/O, deterministic for the same input.
 */

export type SeatGuest = {
  id: number
  name: string
  side?: string | null
  group?: string | null
  rsvp?: string | null
  type?: string | null
}

/** x/y: position on the floor plan, used to seat parents close to their children's table. */
export type SeatTable = { id: number; name: string; seats: number; x?: number; y?: number }

export type SeatRule = { a: number; b: number; type: 'together' | 'apart' }

/** Where auto-arrange puts children. Infants always stay with their family. */
export type ChildSeating = 'family' | 'kidsTable'

/** Fewer children than this don't get a table of their own. */
export const MIN_KIDS_TABLE = 3

/** guestId → tableId (missing or null = unseated) */
export type Assignments = Record<number, number | null | undefined>

/** Declined guests are never seated. */
export const isSeatable = (g: SeatGuest) => g.rsvp !== 'Declined'

/** Babies usually sit on a lap or in a high chair: they don't take a seat. */
export const seatsNeeded = (g: SeatGuest) => (g.type === 'Infant' ? 0 : 1)

const isChild = (g: SeatGuest) => g.type === 'Child'
/** Children and infants: guests who should have an adult of their party nearby. */
export const isMinor = (g: SeatGuest) => isChild(g) || g.type === 'Infant'

const seatsFor = (members: SeatGuest[]) => members.reduce((n, g) => n + seatsNeeded(g), 0)

const groupKey = (g: SeatGuest) => g.group?.trim().toLowerCase() || null

export type SeatingIssue =
  | { kind: 'overCapacity'; tableId: number; used: number; seats: number }
  | { kind: 'apart'; tableId: number; a: number; b: number }
  | { kind: 'together'; a: number; b: number }
  | { kind: 'childAlone'; tableId: number; guest: number }

/** Every problem in a plan: full tables, "apart" pairs sharing a table, "together" pairs split up, children away from their family. */
export function checkSeating({
  guests,
  tables,
  rules,
  assignments,
}: {
  guests: SeatGuest[]
  tables: SeatTable[]
  rules: SeatRule[]
  assignments: Assignments
}): SeatingIssue[] {
  const issues: SeatingIssue[] = []
  const byId = new Map(guests.map((g) => [g.id, g]))
  for (const table of tables) {
    const used = guests.filter((g) => isSeatable(g) && assignments[g.id] === table.id).reduce((n, g) => n + seatsNeeded(g), 0)
    if (used > table.seats) issues.push({ kind: 'overCapacity', tableId: table.id, used, seats: table.seats })
  }
  for (const rule of rules) {
    const a = byId.get(rule.a)
    const b = byId.get(rule.b)
    if (!a || !b || !isSeatable(a) || !isSeatable(b)) continue
    const ta = assignments[a.id] ?? null
    const tb = assignments[b.id] ?? null
    if (rule.type === 'apart' && ta !== null && ta === tb) issues.push({ kind: 'apart', tableId: ta, a: a.id, b: b.id })
    // Only a problem once both are seated, at different tables
    if (rule.type === 'together' && ta !== null && tb !== null && ta !== tb) issues.push({ kind: 'together', a: a.id, b: b.id })
  }
  const seatable = guests.filter(isSeatable)
  const kidsTables = new Set(kidsTableIds(seatable, assignments))
  for (const party of partiesOf(seatable, rules)) {
    // Like "together": only a problem once an adult of the party has a seat somewhere else
    const adultTables = new Set(party.filter((g) => !isMinor(g) && assignments[g.id] != null).map((g) => assignments[g.id]))
    if (!adultTables.size) continue
    for (const g of party) {
      const t = assignments[g.id]
      if (!isMinor(g) || t == null || adultTables.has(t)) continue
      if (isChild(g) && kidsTables.has(t)) continue
      issues.push({ kind: 'childAlone', tableId: t, guest: g.id })
    }
  }
  return issues
}

/** Minimal union-find over guest ids. */
function unionFind(ids: number[]) {
  const parent = new Map(ids.map((id) => [id, id]))
  const find = (x: number): number => {
    let root = x
    while (parent.get(root) !== root) root = parent.get(root)!
    while (parent.get(x) !== root) {
      const next = parent.get(x)!
      parent.set(x, root)
      x = next
    }
    return root
  }
  const union = (a: number, b: number) => {
    if (!parent.has(a) || !parent.has(b)) return
    parent.set(find(a), find(b))
  }
  return { find, union }
}

/** Splits guests into parties: same family/group plus anyone linked by "together" rules. */
function partiesOf(guests: SeatGuest[], rules: SeatRule[], byGroup = true): SeatGuest[][] {
  const uf = unionFind(guests.map((g) => g.id))
  if (byGroup) {
    const firstInGroup = new Map<string, number>()
    for (const g of guests) {
      const key = groupKey(g)
      if (!key) continue
      if (firstInGroup.has(key)) uf.union(g.id, firstInGroup.get(key)!)
      else firstInGroup.set(key, g.id)
    }
  }
  for (const r of rules) if (r.type === 'together') uf.union(r.a, r.b)
  const parties = new Map<number, SeatGuest[]>()
  for (const g of guests) {
    const root = uf.find(g.id)
    if (!parties.has(root)) parties.set(root, [])
    parties.get(root)!.push(g)
  }
  return [...parties.values()]
}

/** Tables where only children sit (at least two of them, so one stray child doesn't count). */
export function kidsTableIds(guests: SeatGuest[], assignments: Assignments): number[] {
  const tables = new Map<number, { children: number; adults: number }>()
  for (const g of guests) {
    const t = assignments[g.id]
    if (t == null || !isSeatable(g)) continue
    const at = tables.get(t) ?? { children: 0, adults: 0 }
    if (isChild(g)) at.children++
    else if (!isMinor(g)) at.adults++
    tables.set(t, at)
  }
  return [...tables].filter(([, at]) => at.adults === 0 && at.children >= 2).map(([id]) => id)
}

/**
 * Smallest groups that should move together: guests tied by a "together" rule, with
 * each child attached to an adult of the party. Children are shared between adults,
 * so every unit stays small enough to fit somewhere.
 */
function unitsOf(members: SeatGuest[], rules: SeatRule[]): SeatGuest[][] {
  const blocks = partiesOf(members, rules, false)
  const withAdult = blocks.filter((b) => b.some((g) => !isMinor(g)))
  const minorsOnly = blocks.filter((b) => b.every(isMinor))
  if (!withAdult.length) return blocks
  const units = withAdult.map((b) => [...b])
  for (const block of minorsOnly) {
    const load = (u: SeatGuest[]) => u.filter(isMinor).length * 100 + u.length
    units.reduce((best, u) => (load(u) < load(best) ? u : best)).push(...block)
  }
  return units
}

export type ArrangeInput = {
  guests: SeatGuest[]
  tables: SeatTable[]
  rules: SeatRule[]
  assignments?: Assignments
  mode?: 'fill' | 'all'
  children?: ChildSeating
}

export type ArrangeResult = {
  assignments: Assignments
  /** Guests who could not be placed (not enough room or only conflicting tables). */
  unseated: number[]
  /** Parties that had to be split across tables because no table could hold them whole. */
  splitParties: number[][]
  /** Tables where only children sit (kids' table mode). */
  kidsTables: number[]
  /** Why some or all children sit with their family although a kids' table was asked for. */
  kidsTableSkipped: 'tooFew' | 'noRoom' | null
  /** Children who were meant for a kids' table but had to sit with their family. */
  kidsWithFamily: number
  /** Children and infants with no family/group or rule, so nobody to seat them with. */
  ungroupedChildren: number
}

/** Corner to corner of the room, in floor-plan units. */
const ROOM_DIAGONAL = 1900

/** What makes a plan worse, most important first. Seat limits and "apart" rules are never traded. */
const COST = {
  unseated: 1e8,
  childAlone: 1e6,
  brokenTogether: 1e5,
  splitParty: 1e4,
  /** Per adult, for a kids' table at the far end of the room. */
  farFromKids: 200,
  /** Per guest in the minority side of a table. */
  mixedSides: 20,
  /** Per child with no children from other families at the table. */
  noPlaymates: 8,
  /** Reward for a full table, so guests don't spread thinly. */
  fullTable: 2,
}

/** Improvement rounds: plans settle after two or three, the cap only guarantees an end. */
const MAX_ROUNDS = 8

/**
 * Auto-arrange guests at tables: places the biggest parties first, then improves the plan
 * by moving and swapping people while that helps.
 *
 * - Keeps each family/group (plus "together" rules) at one table when it fits.
 * - A family that must split keeps an adult with its children.
 * - Never seats an "apart" pair at the same table, or more guests than seats.
 * - Prefers tables already holding the same side, then other children, then the snuggest fit.
 * - children 'kidsTable': children sit at tables of their own, their parents as close as possible.
 * - mode 'fill': keeps everyone already seated and only places the rest.
 *   mode 'all': clears the plan and starts over.
 */
export function autoArrange(input: ArrangeInput): ArrangeResult {
  const result = arrange(input, true)
  // A kids' table can use up seats adults need: seating everyone matters more
  if (input.children === 'kidsTable' && result.unseated.length) {
    const withoutNew = arrange(input, false)
    if (withoutNew.unseated.length < result.unseated.length) return withoutNew
  }
  return result
}

/**
 * How many new tables would help: enough for everyone to get a seat and, if asked for, for
 * children to get their own table. Stops as soon as another table changes nothing.
 */
export function extraTablesNeeded({ newTableSeats, max, ...input }: ArrangeInput & { newTableSeats: number; max: number }): number {
  const need = seatsFor(input.guests.filter(isSeatable))
  const capacity = input.tables.reduce((n, t) => n + t.seats, 0)
  const nextId = Math.max(0, ...input.tables.map((t) => t.id)) + 1
  const withExtra = (n: number) => {
    const extra = Array.from({ length: n }, (_, i): SeatTable => ({ id: nextId + i, name: '', seats: newTableSeats }))
    const { unseated, kidsWithFamily, kidsTableSkipped } = autoArrange({ ...input, tables: [...input.tables, ...extra] })
    return { unseated: unseated.length, kids: kidsTableSkipped === 'noRoom' ? kidsWithFamily : 0 }
  }
  let count = Math.min(max, Math.max(0, Math.ceil((need - capacity) / newTableSeats)))
  let current = withExtra(count)
  while (count < max && (current.unseated || current.kids)) {
    const next = withExtra(count + 1)
    const better = next.unseated < current.unseated || (next.unseated === current.unseated && next.kids < current.kids)
    if (!better) break
    current = next
    count++
  }
  return count
}

function arrange({ guests, tables, rules, assignments = {}, mode = 'fill', children = 'family' }: ArrangeInput, allowNewKidsTables: boolean): ArrangeResult {
  const seatable = guests.filter(isSeatable)
  const tableById = new Map(tables.map((t) => [t.id, t]))
  const result: Assignments = {}
  for (const g of guests) result[g.id] = null

  // Start from the current plan in fill mode (dropping seats at tables that no longer exist)
  if (mode === 'fill') {
    for (const g of seatable) {
      const t = assignments[g.id]
      if (t != null && tableById.has(t)) result[g.id] = t
    }
  }
  /** Seated before we started: never moved. */
  const locked = new Set(seatable.filter((g) => result[g.id] != null).map((g) => g.id))

  const used = new Map(tables.map((t) => [t.id, 0]))
  const occupants = new Map<number, SeatGuest[]>(tables.map((t) => [t.id, []]))
  const place = (members: SeatGuest[], tableId: number | null) => {
    for (const m of members) {
      const from = result[m.id]
      if (from === tableId && occupants.get(from!)?.includes(m)) continue
      if (from != null && occupants.get(from)!.includes(m)) {
        used.set(from, used.get(from)! - seatsNeeded(m))
        occupants.set(from, occupants.get(from)!.filter((o) => o !== m))
      }
      result[m.id] = tableId
      if (tableId != null) {
        used.set(tableId, used.get(tableId)! + seatsNeeded(m))
        occupants.get(tableId)!.push(m)
      }
    }
  }
  for (const g of seatable) if (result[g.id] != null) place([g], result[g.id]!)

  const apart = new Map<number, Set<number>>()
  for (const r of rules) {
    if (r.type !== 'apart') continue
    if (!apart.has(r.a)) apart.set(r.a, new Set())
    if (!apart.has(r.b)) apart.set(r.b, new Set())
    apart.get(r.a)!.add(r.b)
    apart.get(r.b)!.add(r.a)
  }
  const clash = (as: SeatGuest[], bs: SeatGuest[]) =>
    as.some((a) => {
      const avoid = apart.get(a.id)
      return avoid !== undefined && bs.some((b) => avoid.has(b.id))
    })
  const free = (tableId: number) => tableById.get(tableId)!.seats - used.get(tableId)!
  const fits = (tableId: number, members: SeatGuest[]) =>
    free(tableId) >= seatsFor(members) && !clash(members, occupants.get(tableId)!) && !clash(members, members)
  /** 0 (same spot) to 1 (across the room). */
  const distance = (a: number, b: number) => {
    const [p, q] = [tableById.get(a)!, tableById.get(b)!]
    return Math.hypot((p.x ?? 0) - (q.x ?? 0), (p.y ?? 0) - (q.y ?? 0)) / ROOM_DIAGONAL
  }

  const parties = partiesOf(seatable, rules)
  const partyOf = new Map<number, number>()
  parties.forEach((members, i) => members.forEach((m) => partyOf.set(m.id, i)))

  /* ---------- Kids' tables ---------- */
  const kidsTables = new Set<number>(children === 'kidsTable' ? kidsTableIds(seatable, result) : [])
  let kidsTableSkipped: ArrangeResult['kidsTableSkipped'] = null
  let kidsWithFamily = 0
  if (children === 'kidsTable') {
    // "Sit together" wins: a child tied to an adult, or to someone seated elsewhere, is not moved to a kids' table
    const pool: SeatGuest[][] = partiesOf(seatable, rules, false)
      .filter((tied) => tied.every((g) => isChild(g) && (!locked.has(g.id) || kidsTables.has(result[g.id]!))))
      .map((tied) => tied.filter((g) => !locked.has(g.id)))
      .filter((tied) => tied.length > 0)
    const poolSize = pool.flat().length
    const alreadyThere = [...kidsTables].reduce((n, t) => n + occupants.get(t)!.length, 0)

    if (poolSize && alreadyThere + poolSize < MIN_KIDS_TABLE) kidsTableSkipped = 'tooFew'
    else if (poolSize) {
      const byParty = new Map<number, SeatGuest[][]>()
      for (const tied of pool) {
        const p = partyOf.get(tied[0].id)!
        byParty.set(p, [...(byParty.get(p) ?? []), tied])
      }
      const siblings = [...byParty.values()].sort((a, b) => b.flat().length - a.flat().length || a[0][0].name.localeCompare(b[0][0].name))

      // Open empty tables until all children have a seat: one that fits the rest snugly, else the biggest
      const opened: number[] = []
      if (allowNewKidsTables) {
        let missing = poolSize - [...kidsTables].reduce((n, t) => n + Math.max(0, free(t)), 0)
        const central = (t: SeatTable) => tables.reduce((n, o) => n + distance(t.id, o.id), 0)
        const empty = tables.filter((t) => !occupants.get(t.id)!.length && t.seats >= MIN_KIDS_TABLE)
        while (missing > 0 && empty.length) {
          const enough = empty.some((t) => t.seats >= missing)
          empty.sort((a, b) =>
            enough
              ? Number(b.seats >= missing) - Number(a.seats >= missing) || a.seats - b.seats || central(a) - central(b) || a.id - b.id
              : b.seats - a.seats || central(a) - central(b) || a.id - b.id,
          )
          const next = empty.shift()!
          opened.push(next.id)
          kidsTables.add(next.id)
          missing -= next.seats
        }
      }

      // Siblings together, at the table with the most room, so tables fill evenly
      const seatKids = (kids: SeatGuest[]) => {
        const mates = (t: number) => occupants.get(t)!.filter((o) => partyOf.get(o.id) === partyOf.get(kids[0].id)).length
        const best = [...kidsTables].filter((t) => fits(t, kids)).sort((a, b) => mates(b) - mates(a) || free(b) - free(a) || a - b)[0]
        if (best !== undefined) place(kids, best)
        return best !== undefined
      }
      for (const family of siblings) if (!seatKids(family.flat())) family.forEach(seatKids)

      // Don't leave one or two children at a table of their own
      for (const t of opened) {
        if (occupants.get(t)!.length >= MIN_KIDS_TABLE) continue
        place(occupants.get(t)!, null)
        kidsTables.delete(t)
      }
      kidsWithFamily = pool.flat().filter((g) => result[g.id] == null).length
      if (kidsWithFamily) kidsTableSkipped = 'noRoom'
    }
  }
  const atKidsTable = (g: SeatGuest) => result[g.id] != null && kidsTables.has(result[g.id]!)
  const openTables = tables.filter((t) => !kidsTables.has(t.id))
  const kidsTablesOf = parties.map((members) => [...new Set(members.filter(atKidsTable).map((m) => result[m.id]!))])
  const farFromKids = (party: number, tableId: number) => kidsTablesOf[party].reduce((n, t) => n + distance(t, tableId), 0) / (kidsTablesOf[party].length || 1)

  /* ---------- First pass: biggest parties first ---------- */
  const score = (tableId: number, members: SeatGuest[], party: number) => {
    let s = 0
    const occ = occupants.get(tableId)!
    const own = occ.filter((o) => partyOf.get(o.id) === party)
    // Join party members who are already seated there; children need one of their adults most
    s += own.length * 1000
    if (members.every(isMinor) && own.some((o) => !isMinor(o))) s += 100_000
    const sides = members.map((m) => m.side).filter(Boolean)
    if (occ.length && sides.length) s += (occ.filter((o) => o.side && sides.includes(o.side)).length / occ.length) * 100
    if (members.some(isMinor) && occ.some((o) => isMinor(o) && partyOf.get(o.id) !== party)) s += 60
    s -= farFromKids(party, tableId) * COST.farFromKids
    // Snug fit: less leftover space is better; slight preference for tables already in use
    s -= free(tableId) - seatsFor(members)
    if (occ.length) s += 5
    return s
  }
  const placeBest = (members: SeatGuest[], party: number) => {
    const options = openTables.filter((t) => fits(t.id, members)).map((t) => ({ id: t.id, score: score(t.id, members, party) }))
    options.sort((a, b) => b.score - a.score || a.id - b.id)
    if (options[0]) place(members, options[0].id)
    return options.length > 0
  }

  const waitingOf = (members: SeatGuest[]) => members.filter((m) => result[m.id] == null)
  const ordered = parties
    .map((members, party) => ({ members, party, waiting: waitingOf(members) }))
    .filter((p) => p.waiting.length > 0)
    // Ties: alphabetical for stable output
    .sort((a, b) => seatsFor(b.waiting) - seatsFor(a.waiting) || a.members[0].name.localeCompare(b.members[0].name))

  for (const { party, waiting } of ordered) {
    if (placeBest(waiting, party)) continue
    const units = unitsOf(waiting, rules).sort((a, b) => seatsFor(b) - seatsFor(a))
    for (const unit of units) {
      if (placeBest(unit, party)) continue
      // Last resort: one by one, adults first so children can join them
      for (const m of [...unit].sort((a, b) => Number(isMinor(a)) - Number(isMinor(b)))) placeBest([m], party)
    }
  }

  /* ---------- Second pass: move and swap while it helps ---------- */
  const togetherIn = parties.map((): SeatRule[] => [])
  for (const r of rules) if (r.type === 'together' && partyOf.has(r.a) && partyOf.has(r.b)) togetherIn[partyOf.get(r.a)!].push(r)

  const partyCost = (party: number) => {
    const at = new Set<number>()
    const adultsAt = new Set<number>()
    let cost = 0
    for (const m of parties[party]) {
      const t = result[m.id]
      if (t == null) cost += COST.unseated
      else if (!kidsTables.has(t)) {
        at.add(t)
        if (!isMinor(m)) {
          adultsAt.add(t)
          if (kidsTablesOf[party].length) cost += farFromKids(party, t) * COST.farFromKids
        }
      }
    }
    if (adultsAt.size) for (const m of parties[party]) if (isMinor(m) && result[m.id] != null && !atKidsTable(m) && !adultsAt.has(result[m.id]!)) cost += COST.childAlone
    for (const r of togetherIn[party]) if (result[r.a] != null && result[r.b] != null && result[r.a] !== result[r.b]) cost += COST.brokenTogether
    return cost + Math.max(0, at.size - 1) * COST.splitParty
  }
  const tableCost = (tableId: number) => {
    let bride = 0
    let groom = 0
    let minors = 0
    const families = new Set<number>()
    for (const o of occupants.get(tableId)!) {
      if (o.side === "Bride's Side") bride++
      else if (o.side === "Groom's Side") groom++
      if (isMinor(o)) {
        minors++
        families.add(partyOf.get(o.id)!)
      }
    }
    const full = used.get(tableId)! / tableById.get(tableId)!.seats
    return Math.min(bride, groom) * COST.mixedSides + (families.size === 1 ? minors * COST.noPlaymates : 0) - full * full * COST.fullTable
  }

  type Mover = { party: number; members: SeatGuest[]; from: number | null; need: number }
  /** Everyone we may move: each party's share of a table, and the smaller units inside it. */
  const movers = () => {
    const list: Mover[] = []
    parties.forEach((members, party) => {
      const shares = new Map<number | null, SeatGuest[]>()
      for (const m of members) {
        if (locked.has(m.id) || atKidsTable(m)) continue
        const from = result[m.id] ?? null
        shares.set(from, [...(shares.get(from) ?? []), m])
      }
      for (const [from, share] of shares) {
        const units = unitsOf(share, rules)
        if (units.length > 1) list.push({ party, members: share, from, need: seatsFor(share) })
        for (const unit of units) list.push({ party, members: unit, from, need: seatsFor(unit) })
      }
    })
    return list
  }
  const stillThere = (m: Mover) => m.members.every((g) => (result[g.id] ?? null) === m.from)
  const costOf = (partyIds: number[], tableIds: (number | null)[]) =>
    partyIds.reduce((n, p) => n + partyCost(p), 0) + tableIds.reduce((n: number, t) => n + (t == null ? 0 : tableCost(t)), 0)
  /** Keeps a change only when the plan gets better. */
  const attempt = (partyIds: number[], tableIds: (number | null)[], apply: () => void, undo: () => void) => {
    const before = costOf(partyIds, tableIds)
    apply()
    if (costOf(partyIds, tableIds) < before - 1e-6) return true
    undo()
    return false
  }

  for (let round = 0; round < MAX_ROUNDS; round++) {
    let improved = false
    for (const m of movers()) {
      if (!stillThere(m)) continue
      for (const { id } of openTables) {
        if (id === m.from || !fits(id, m.members)) continue
        const from = m.from
        if (attempt([m.party], [from, id], () => place(m.members, id), () => place(m.members, from))) {
          improved = true
          m.from = id
        }
      }
    }
    const list = movers().filter((m) => m.from != null)
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]
        const b = list[j]
        if (a.from === b.from || a.party === b.party) continue
        if (free(a.from!) + a.need < b.need || free(b.from!) + b.need < a.need) continue
        if (!stillThere(a)) break
        if (!stillThere(b)) continue
        const staying = (m: Mover) => occupants.get(m.from!)!.filter((o) => !m.members.includes(o))
        if (clash(a.members, staying(b)) || clash(b.members, staying(a)) || clash(a.members, a.members) || clash(b.members, b.members)) continue
        const [ta, tb] = [a.from, b.from]
        const swap = (toA: number | null, toB: number | null) => {
          place(a.members, toA)
          place(b.members, toB)
        }
        if (attempt([a.party, b.party], [ta, tb], () => swap(tb, ta), () => swap(ta, tb))) {
          improved = true
          a.from = tb
          b.from = ta
        }
      }
    }
    if (!improved) break
  }

  const splitParties = parties
    .map((members) => members.filter((m) => !locked.has(m.id) && !atKidsTable(m)))
    .filter((members) => new Set(members.map((m) => result[m.id])).size > 1)
    .map((members) => members.map((m) => m.id))

  return {
    assignments: result,
    unseated: waitingOf(seatable).map((g) => g.id),
    splitParties,
    kidsTables: [...kidsTables],
    kidsTableSkipped,
    kidsWithFamily,
    ungroupedChildren: parties.filter((p) => p.length === 1 && isMinor(p[0]) && !atKidsTable(p[0])).length,
  }
}
