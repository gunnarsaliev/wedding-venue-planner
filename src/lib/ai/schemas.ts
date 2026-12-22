/**
 * Zod schemas for the wedding MCP tools (used by Eve and any MCP client).
 * Each `*Shape` is a raw shape, as the MCP server expects; `z.object(shape)`
 * re-validates and types the arguments inside each handler.
 */
import { z } from 'zod'

import {
  EXPENSE_CATEGORIES,
  FUNDING_SOURCES,
  FUNDING_STATUSES,
  GUEST_SIDES,
  GUEST_TYPES,
  PAYMENT_STATUSES,
  RSVP_STATUSES,
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TIMELINE_AUDIENCES,
  TIMELINE_PHASES,
} from '@/lib/constants'

const isoDate = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Use an ISO date, e.g. 2027-06-12')
  .describe('ISO date, e.g. 2027-06-12')

const money = z.number().min(0).max(100_000_000)

/** Only needed by external MCP clients; Eve's requests are already scoped to the active wedding. */
const weddingId = z
  .number()
  .int()
  .optional()
  .describe('Wedding ID. Omit inside Eve, where the active wedding is used automatically.')

/* ---------------- Read ---------------- */

export const overviewShape = { weddingId }

export const listGuestsShape = {
  weddingId,
  rsvpStatus: z.enum(RSVP_STATUSES).optional(),
  side: z.enum(GUEST_SIDES).optional(),
  search: z.string().max(100).optional().describe('Part of a name, family/group or email'),
  limit: z.number().int().min(1).max(200).default(50),
}

export const listTasksShape = {
  weddingId,
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  category: z.enum(TASK_CATEGORIES).optional(),
  timelinePhase: z.enum(TIMELINE_PHASES).optional(),
  dueWithinDays: z.number().int().min(0).max(730).optional().describe('Only open tasks due within this many days (includes overdue)'),
  search: z.string().max(100).optional(),
  limit: z.number().int().min(1).max(200).default(50),
}

export const listBudgetShape = {
  weddingId,
  entryType: z.enum(['expense', 'fund']).optional(),
  category: z.enum(EXPENSE_CATEGORIES).optional(),
}

export const compareVenuesShape = { weddingId }
export const getTimelineShape = { weddingId }

/* ---------------- Guests ---------------- */

/**
 * Guest input is deliberately forgiving: only the name is required, and every
 * other field accepts null / empty / loosely-worded values (e.g. side "bride",
 * accommodation "yes", table 4). `normalizeGuest` turns it into clean data and
 * drops anything it can't understand instead of failing the whole request.
 */
const loose = z.union([z.string(), z.number(), z.boolean(), z.null()]).optional()

const guestFields = {
  email: loose.describe('Email address'),
  phone: loose.describe('Phone number'),
  side: loose.describe(`One of: ${GUEST_SIDES.join(', ')}`),
  groupOrFamily: loose.describe('e.g. "Ivanov family", "University friends"'),
  guestType: loose.describe(`One of: ${GUEST_TYPES.join(', ')} (default Adult)`),
  rsvpStatus: loose.describe(`One of: ${RSVP_STATUSES.join(', ')} (default Pending)`),
  dietaryRestrictions: loose.describe('e.g. "Vegan", "Nut allergy"'),
  needsAccommodation: loose.describe('true if they need a hotel room'),
  tableNumber: loose.describe('Table number or name'),
  songRequest: loose,
}

export const guestInput = z.object({
  fullName: z.string().trim().min(1).max(160).describe('Guest name (the only required field)'),
  ...guestFields,
})

export const addGuestsShape = {
  weddingId,
  guests: z.array(guestInput).min(1).max(50).describe('One or more guests to add. Only fullName is required.'),
}

export const updateGuestShape = {
  weddingId,
  guestId: z.number().int().optional(),
  name: z.string().max(160).optional().describe('Guest name (or part of it) when the ID is unknown'),
  changes: z
    .object({ fullName: loose.describe('New name'), ...guestFields })
    .describe('Only the fields to change'),
}

type GuestEnumKey = 'side' | 'guestType' | 'rsvpStatus'
const ENUMS: Record<GuestEnumKey, readonly string[]> = { side: GUEST_SIDES, guestType: GUEST_TYPES, rsvpStatus: RSVP_STATUSES }
const ALIASES: Record<GuestEnumKey, Record<string, string>> = {
  side: { bride: "Bride's Side", brides: "Bride's Side", groom: "Groom's Side", grooms: "Groom's Side", both: 'Mutual', shared: 'Mutual', mutual: 'Mutual' },
  guestType: { adult: 'Adult', child: 'Child', kid: 'Child', infant: 'Infant', baby: 'Infant' },
  rsvpStatus: { pending: 'Pending', yes: 'Attending', attending: 'Attending', confirmed: 'Attending', coming: 'Attending', accepted: 'Attending', no: 'Declined', declined: 'Declined', 'not attending': 'Declined', 'not coming': 'Declined' },
}

const text = (v: unknown, max = 300) => {
  if (v === null || v === undefined || typeof v === 'boolean') return undefined
  const s = String(v).trim()
  return s ? s.slice(0, max) : undefined
}

const matchEnum = (key: GuestEnumKey, v: unknown) => {
  const s = text(v)?.toLowerCase()
  if (!s) return undefined
  const exact = ENUMS[key].find((o) => o.toLowerCase() === s)
  if (exact) return exact
  const cleaned = s.replace(/[’']s?\b|\s*side$/g, '').trim()
  return ALIASES[key][s] ?? ALIASES[key][cleaned]
}

const bool = (v: unknown) => {
  if (typeof v === 'boolean') return v
  const s = text(v)?.toLowerCase()
  if (!s) return undefined
  if (['true', 'yes', 'y', '1', 'needed', 'needs'].includes(s)) return true
  if (['false', 'no', 'n', '0', 'none'].includes(s)) return false
  return undefined
}

export type CleanGuest = {
  fullName?: string
  email?: string
  phone?: string
  side?: (typeof GUEST_SIDES)[number]
  groupOrFamily?: string
  guestType?: (typeof GUEST_TYPES)[number]
  rsvpStatus?: (typeof RSVP_STATUSES)[number]
  dietaryRestrictions?: string
  needsAccommodation?: boolean
  tableNumber?: string
  songRequest?: string
}

/** Cleans loosely-typed guest input; returns the clean data plus notes about anything dropped. */
export function normalizeGuest(input: Record<string, unknown>): { data: CleanGuest; ignored: string[] } {
  const ignored: string[] = []
  const data: CleanGuest = {}
  const set = <K extends keyof CleanGuest>(k: K, v: CleanGuest[K] | undefined, raw: unknown) => {
    if (v !== undefined) data[k] = v
    else if (text(raw) !== undefined) ignored.push(`${k} "${text(raw)}"`)
  }

  set('fullName', text(input.fullName, 160), input.fullName)
  const email = text(input.email, 200)
  set('email', email && z.email().safeParse(email).success ? email.toLowerCase() : undefined, input.email)
  set('phone', text(input.phone, 50), input.phone)
  set('side', matchEnum('side', input.side) as CleanGuest['side'], input.side)
  set('groupOrFamily', text(input.groupOrFamily, 120), input.groupOrFamily)
  set('guestType', matchEnum('guestType', input.guestType) as CleanGuest['guestType'], input.guestType)
  set('rsvpStatus', matchEnum('rsvpStatus', input.rsvpStatus) as CleanGuest['rsvpStatus'], input.rsvpStatus)
  set('dietaryRestrictions', text(input.dietaryRestrictions), input.dietaryRestrictions)
  set('needsAccommodation', bool(input.needsAccommodation), input.needsAccommodation)
  set('tableNumber', text(input.tableNumber, 20), input.tableNumber)
  set('songRequest', text(input.songRequest, 200), input.songRequest)
  return { data, ignored }
}

/* ---------------- Tasks ---------------- */

export const addTaskShape = {
  weddingId,
  title: z.string().trim().min(2).max(160),
  category: z.enum(TASK_CATEGORIES).optional(),
  timelinePhase: z.enum(TIMELINE_PHASES).optional(),
  status: z.enum(TASK_STATUSES).default('todo'),
  priority: z.enum(TASK_PRIORITIES).default('medium').describe('urgent, high, medium or low'),
  dueDate: isoDate.optional(),
  subtasks: z.array(z.string().trim().min(1).max(160)).max(20).optional(),
  notes: z.string().max(4000).optional().describe('Saved as the task description'),
  assignToMe: z.boolean().optional().describe('Assign the task to the person chatting'),
}

export const updateTaskShape = {
  weddingId,
  taskId: z.number().int().optional(),
  title: z.string().max(160).optional().describe('Task title (or part of it) when the ID is unknown'),
  status: z.enum(TASK_STATUSES).optional(),
  dueDate: isoDate.optional(),
  category: z.enum(TASK_CATEGORIES).optional(),
  timelinePhase: z.enum(TIMELINE_PHASES).optional(),
  addSubtasks: z.array(z.string().trim().min(1).max(160)).max(20).optional(),
  completeSubtasks: z.array(z.string()).max(20).optional().describe('Subtask labels (or parts of them) to tick off'),
  rename: z.string().trim().min(2).max(160).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  notes: z.string().max(5000).optional().describe('Replaces the task notes (description)'),
}

/* ---------------- Budget ---------------- */

export const logFundingShape = {
  weddingId,
  fundingSource: z.enum(FUNDING_SOURCES),
  pledgedAmount: money.optional(),
  receivedAmount: money.optional(),
  fundingStatus: z.enum(FUNDING_STATUSES).optional(),
  mode: z
    .enum(['add', 'set'])
    .default('add')
    .describe('"add" increases the contributor’s existing amounts (e.g. another €500 arrived); "set" replaces them'),
  notes: z.string().max(2000).optional(),
}

export const logExpenseShape = {
  weddingId,
  expenseId: z.number().int().optional().describe('Update this expense instead of matching by title'),
  title: z.string().trim().min(1).max(160).describe('e.g. "Photographer", "Wedding dress"'),
  category: z.enum(EXPENSE_CATEGORIES).optional().describe('Required when creating a new expense'),
  estimatedCost: money.optional(),
  actualCost: money.optional(),
  paidAmount: money.optional().describe('Total paid so far (replaces the current value)'),
  addPayment: money.optional().describe('A new payment to add on top of what was already paid'),
  paymentStatus: z.enum(PAYMENT_STATUSES).optional(),
  dueDate: isoDate.optional(),
  notes: z.string().max(2000).optional(),
}

/* ---------------- Timeline ---------------- */

export const addTimelineItemShape = {
  weddingId,
  timeSlot: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24h HH:MM'),
  title: z.string().trim().min(2).max(160),
  locationArea: z.string().max(120).optional(),
  audience: z.enum(TIMELINE_AUDIENCES).default('Public Guest Program'),
  notes: z.string().max(2000).optional(),
}

/* ---------------- Seating ---------------- */

export const getSeatingShape = { weddingId }

export const seatGuestsShape = {
  weddingId,
  seats: z
    .array(
      z.object({
        guest: z.string().min(1).max(160).describe('Guest name (or part of it), or family/group name when wholeGroup is true'),
        table: z
          .string()
          .max(40)
          .nullable()
          .describe('Table name ("Table 3", "Head table") or just its number; null to remove the guest from their table'),
        wholeGroup: z.boolean().default(false).describe('Seat everyone in that family/group, not one guest'),
      }),
    )
    .min(1)
    .max(100),
  createMissingTables: z.boolean().default(false).describe('Create a round table when the named table does not exist yet'),
}

export const autoArrangeSeatingShape = {
  weddingId,
  mode: z
    .enum(['fill', 'all'])
    .default('fill')
    .describe('fill: keep current seats and place everyone else; all: redo the whole plan from scratch'),
  children: z
    .enum(['family', 'kidsTable'])
    .default('family')
    .describe("family: children sit with their family; kidsTable: children get their own table with their parents nearby (needs 3+ children; infants always stay with family)"),
  addTablesIfNeeded: z.boolean().default(false).describe("Add round tables of 8 when there are not enough seats or no free table for a kids' table"),
}

export const addSeatingRuleShape = {
  weddingId,
  guestA: z.string().min(1).max(160).describe('First guest name'),
  guestB: z.string().min(1).max(160).describe('Second guest name'),
  type: z.enum(['together', 'apart']).describe('together: must share a table; apart: must never share a table'),
}

export const getGiftListShape = { weddingId }

const giftFields = {
  title: z.string().trim().min(1).max(140).describe('Short gift name, e.g. "KitchenAid stand mixer" or "Honeymoon in Japan"'),
  kind: z.enum(['item', 'fund']).optional().describe('item = a physical gift guests reserve; fund = money fund guests pledge to (honeymoon, new home…)'),
  description: z.string().max(600).optional(),
  url: z.url().max(1000).optional().describe('Shop link (https)'),
  imageUrl: z.url().max(1000).optional(),
  price: z.number().min(0).optional().describe('Price per item, in the wedding currency'),
  quantity: z.number().int().min(1).max(100).optional().describe('How many of this item (e.g. 6 wine glasses)'),
  goal: z.number().min(0).optional().describe('Fund target amount; 0 or omitted = no target'),
  priority: z.enum(['mustHave', 'niceToHave']).optional(),
  hidden: z.boolean().optional().describe('Hide from guests without deleting'),
}

export const addGiftsShape = {
  weddingId,
  gifts: z.array(z.object(giftFields)).min(1).max(30),
  enableList: z.boolean().optional().describe('Also switch the gift list on for guests'),
}

export const updateGiftShape = {
  weddingId,
  gift: z.string().min(1).max(140).describe('Title (or part of it) of the gift to change'),
  changes: z
    .object({ ...giftFields, title: giftFields.title.optional(), received: z.boolean().optional().describe('The couple has received it') })
    .describe('Only the fields to change'),
  remove: z.boolean().optional().describe('Delete the gift (and any reservations for it). Confirm with the user first.'),
}
