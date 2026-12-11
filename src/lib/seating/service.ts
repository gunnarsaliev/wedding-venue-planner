/**
 * Seating reads and writes shared by the planner's server actions and Eve's MCP tools.
 * Every call runs as the given user (`overrideAccess: false`) so workspace rules apply.
 * Keep free of `server-only` imports: the Payload CLI loads the MCP tools that use it.
 */
import type { Payload } from 'payload'

import { relId } from '@/lib/relation'
import type { SeatingTable, User } from '@/payload-types'

import { autoArrange, checkSeating, extraTablesNeeded, type Assignments, type ChildSeating, type SeatGuest, type SeatRule } from './arrange'
import { DEFAULT_SEATS, ROOM_H, ROOM_W, tableSize, type TableShape } from './constants'

export type AsUser = { user: User; overrideAccess: false }

export type PlannerGuest = SeatGuest & { tableId: number | null; dietary: string | null }
export type PlannerTable = { id: number; name: string; shape: TableShape; seats: number; x: number; y: number; rotation: number }
export type PlannerRule = SeatRule & { id: number }

export const toPlannerTable = (t: SeatingTable): PlannerTable => ({
  id: t.id,
  name: t.name,
  shape: (t.shape ?? 'round') as TableShape,
  seats: t.seats ?? DEFAULT_SEATS.round,
  x: t.x ?? ROOM_W / 2,
  y: t.y ?? ROOM_H / 2,
  rotation: t.rotation ?? 0,
})

export async function loadSeating(payload: Payload, weddingId: number, asUser: AsUser) {
  const inWedding = { wedding: { equals: weddingId } }
  const common = { depth: 0, pagination: false as const, limit: 5000, ...asUser }
  const [tables, guests, rules] = await Promise.all([
    payload.find({ collection: 'seating-tables', where: inWedding, sort: 'createdAt', ...common }),
    payload.find({
      collection: 'guests',
      where: inWedding,
      sort: 'fullName',
      select: { fullName: true, side: true, groupOrFamily: true, rsvpStatus: true, guestType: true, seatingTable: true, dietaryRestrictions: true },
      ...common,
    }),
    payload.find({ collection: 'seating-rules', where: inWedding, ...common }),
  ])
  const plannerGuests: PlannerGuest[] = guests.docs.map((g) => ({
    id: g.id,
    name: g.fullName,
    side: g.side ?? null,
    group: g.groupOrFamily ?? null,
    rsvp: g.rsvpStatus ?? 'Pending',
    type: g.guestType ?? 'Adult',
    tableId: relId(g.seatingTable),
    dietary: g.dietaryRestrictions ?? null,
  }))
  const plannerRules: PlannerRule[] = rules.docs.flatMap((r) => {
    const a = relId(r.guestA)
    const b = relId(r.guestB)
    return a && b ? [{ id: r.id, a, b, type: r.type }] : []
  })
  return { tables: tables.docs.map(toPlannerTable), guests: plannerGuests, rules: plannerRules }
}

export const assignmentsOf = (guests: PlannerGuest[]): Assignments => Object.fromEntries(guests.map((g) => [g.id, g.tableId]))

/** Writes guest → table changes, after checking every guest and table belongs to this wedding. */
export async function applyAssignments(
  payload: Payload,
  weddingId: number,
  asUser: AsUser,
  changes: { guestId: number; tableId: number | null }[],
) {
  if (!changes.length) return 0
  const guestIds = [...new Set(changes.map((c) => c.guestId))]
  const tableIds = [...new Set(changes.map((c) => c.tableId).filter((t): t is number => t !== null))]
  const [guests, tables] = await Promise.all([
    payload.find({ collection: 'guests', where: { and: [{ wedding: { equals: weddingId } }, { id: { in: guestIds } }] }, depth: 0, pagination: false, limit: guestIds.length, select: { fullName: true }, ...asUser }),
    tableIds.length
      ? payload.find({ collection: 'seating-tables', where: { and: [{ wedding: { equals: weddingId } }, { id: { in: tableIds } }] }, depth: 0, pagination: false, limit: tableIds.length, select: { name: true }, ...asUser })
      : Promise.resolve({ docs: [] as { id: number }[] }),
  ])
  if (guests.docs.length !== guestIds.length || tables.docs.length !== tableIds.length) throw new Error('Some guests or tables belong to another wedding')

  // Small batches: enough parallelism without flooding the DB connection pool
  const last = new Map(changes.map((c) => [c.guestId, c.tableId]))
  const entries = [...last.entries()]
  for (let i = 0; i < entries.length; i += 10) {
    await Promise.all(
      entries.slice(i, i + 10).map(([id, tableId]) => payload.update({ collection: 'guests', id, data: { seatingTable: tableId }, depth: 0, ...asUser })),
    )
  }
  return entries.length
}

/** Next free spot on a loose grid, so new tables don't stack on top of each other. */
export function nextTablePosition(existing: Pick<PlannerTable, 'x' | 'y'>[], shape: TableShape, seats: number) {
  const { w, h } = tableSize(shape, seats)
  const stepX = 360
  const stepY = 300
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 6; col++) {
      const x = 200 + col * stepX
      const y = 190 + row * stepY
      if (x + w / 2 > ROOM_W || y + h / 2 > ROOM_H) continue
      if (existing.every((t) => Math.abs(t.x - x) > stepX * 0.6 || Math.abs(t.y - y) > stepY * 0.6)) return { x, y }
    }
  }
  return { x: ROOM_W / 2, y: ROOM_H / 2 }
}

/** "Table N" / "Маса N" with the first unused number. */
export function nextTableName(existing: { name: string }[], locale: string) {
  const word = locale === 'bg' ? 'Маса' : 'Table'
  const used = new Set(existing.map((t) => t.name.trim().toLowerCase()))
  let n = existing.length + 1
  for (let i = 1; i <= existing.length + 1; i++) {
    if (!used.has(`${word} ${i}`.toLowerCase()) && !used.has(`table ${i}`) && !used.has(`маса ${i}`)) {
      n = i
      break
    }
  }
  return `${word} ${n}`
}

export async function createTable(
  payload: Payload,
  weddingId: number,
  asUser: AsUser,
  { shape = 'round', seats, name, locale = 'en', existing }: { shape?: TableShape; seats?: number; name?: string; locale?: string; existing: PlannerTable[] },
) {
  const count = seats ?? DEFAULT_SEATS[shape]
  const pos = nextTablePosition(existing, shape, count)
  const doc = await payload.create({
    collection: 'seating-tables',
    data: { wedding: weddingId, name: name?.trim() || nextTableName(existing, locale), shape, seats: count, ...pos, rotation: 0 },
    depth: 0,
    ...asUser,
  })
  return toPlannerTable(doc)
}

/** Auto-arranges and saves the result; optionally adds round tables first when seats run short or children need their own table. */
export async function runAutoArrange(
  payload: Payload,
  weddingId: number,
  asUser: AsUser,
  { mode, children = 'family', addTablesIfNeeded = false, locale = 'en' }: { mode: 'fill' | 'all'; children?: ChildSeating; addTablesIfNeeded?: boolean; locale?: string },
) {
  const data = await loadSeating(payload, weddingId, asUser)
  const before = assignmentsOf(data.guests)
  const input = { guests: data.guests, rules: data.rules, assignments: before, mode, children }
  const added: PlannerTable[] = []
  if (addTablesIfNeeded) {
    const count = extraTablesNeeded({ ...input, tables: data.tables, newTableSeats: DEFAULT_SEATS.round, max: 30 })
    while (added.length < count) added.push(await createTable(payload, weddingId, asUser, { shape: 'round', locale, existing: [...data.tables, ...added] }))
  }
  const tables = [...data.tables, ...added]
  const result = autoArrange({ ...input, tables })
  const changes = data.guests
    .filter((g) => (result.assignments[g.id] ?? null) !== (before[g.id] ?? null))
    .map((g) => ({ guestId: g.id, tableId: result.assignments[g.id] ?? null }))
  await applyAssignments(payload, weddingId, asUser, changes)
  const issues = checkSeating({ guests: data.guests, tables, rules: data.rules, assignments: result.assignments })
  return { ...result, changed: changes.length, tablesAdded: added, tables, issues }
}
