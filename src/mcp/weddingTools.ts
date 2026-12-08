/**
 * Custom Payload MCP tools for wedding workspaces.
 *
 * Exposed at /api/mcp by @payloadcms/plugin-mcp. Eve (the in-app assistant)
 * connects with the signed-in user's session; external MCP clients can use an
 * API key. Every tool:
 *   - validates its arguments with a zod schema (src/lib/ai/schemas.ts)
 *   - resolves the wedding and checks the user may access it
 *   - reads/writes through the Local API with `overrideAccess: false`, so
 *     collection access rules (workspace isolation, vendor limits) still apply
 *
 * Note: keep this module free of `server-only` imports; the Payload CLI loads it.
 */
import type { MCPPluginConfig } from '@payloadcms/plugin-mcp'
import type { PayloadRequest, Where } from 'payload'
import { z } from 'zod'

import { appUser, canAccessWedding, getAllowedWeddingIds, isSuperAdmin } from '@/access/workspaceAccess'
import * as S from '@/lib/ai/schemas'
import { getWeddingOverview, summarizeGuests } from '@/lib/overview'
import { relId } from '@/lib/relation'
import type { User } from '@/payload-types'

type ToolResult = { content: Array<{ type: 'text'; text: string }> }
type MCPTool = NonNullable<NonNullable<MCPPluginConfig['mcp']>['tools']>[number]

export const WEDDING_ID_HEADER = 'x-wedding-id'

const ok = (data: unknown): ToolResult => ({ content: [{ type: 'text', text: JSON.stringify(data) }] })
const fail = (message: string): ToolResult => ok({ ok: false, error: message })

class ToolError extends Error {}

type Ctx = {
  req: PayloadRequest
  user: User
  weddingId: number
  inWedding: Where
  asUser: { user: User; overrideAccess: false }
}

async function resolveContext(req: PayloadRequest, argWeddingId?: number): Promise<Ctx> {
  const user = appUser(req.user)
  if (!user) throw new ToolError('Not authenticated')

  const requested = req.headers.get(WEDDING_ID_HEADER) ?? argWeddingId
  let weddingId: number | null = null
  if (requested != null && requested !== '') {
    if (!(await canAccessWedding(req.payload, user, requested))) throw new ToolError('You don’t have access to that wedding')
    weddingId = Number(requested)
  } else if (!isSuperAdmin(user)) {
    const allowed = await getAllowedWeddingIds(req.payload, user)
    if (allowed.length === 1) weddingId = allowed[0]
    else if (allowed.length > 1) throw new ToolError(`Several weddings available; pass weddingId (one of ${allowed.join(', ')})`)
  }
  if (weddingId === null) throw new ToolError('No wedding selected')

  return {
    req,
    user,
    weddingId,
    inWedding: { wedding: { equals: weddingId } },
    asUser: { user, overrideAccess: false },
  }
}

/**
 * Defines an MCP tool from a zod raw shape. Arguments are re-parsed with the
 * same schema so the handler is fully typed (and defaults are applied).
 */
function defineTool<Shape extends z.ZodRawShape>(def: {
  name: string
  description: string
  shape: Shape
  run: (args: z.output<z.ZodObject<Shape>>, ctx: Ctx) => Promise<unknown>
}): MCPTool {
  const schema = z.object(def.shape)
  return {
    name: def.name,
    description: def.description,
    // plugin-mcp types its shapes with zod 3; the MCP SDK accepts zod 3 and 4 at runtime
    parameters: def.shape as unknown as MCPTool['parameters'],
    handler: async (rawArgs, req) => {
      const parsed = schema.safeParse(rawArgs ?? {})
      if (!parsed.success) return fail(`Invalid input: ${z.prettifyError(parsed.error)}`)
      try {
        const ctx = await resolveContext(req, (parsed.data as { weddingId?: number }).weddingId)
        return ok(await def.run(parsed.data, ctx))
      } catch (error) {
        if (error instanceof ToolError) return fail(error.message)
        req.payload.logger.error({ err: error, msg: `[wedding-mcp] ${def.name} failed` })
        const message = error instanceof Error ? error.message : 'Unknown error'
        return fail(/forbidden|not allowed/i.test(message) ? 'You don’t have permission to do that' : message)
      }
    },
  }
}

const toISO = (d?: string) => (d ? new Date(d).toISOString() : undefined)

/** Minimal Lexical document holding plain-text paragraphs. */
function plainTextToLexical(text: string) {
  return {
    root: {
      type: 'root',
      format: '' as const,
      indent: 0,
      version: 1,
      direction: 'ltr' as const,
      children: text.split(/\n{2,}/).map((para) => ({
        type: 'paragraph',
        format: '' as const,
        indent: 0,
        version: 1,
        direction: 'ltr' as const,
        textFormat: 0,
        children: [{ type: 'text', text: para, detail: 0, format: 0, mode: 'normal', style: '', version: 1 }],
      })),
    },
  }
}

/** Finds exactly one document by ID or by partial title/name match. */
async function findOne<T extends { id: number }>(
  ctx: Ctx,
  collection: 'tasks' | 'guests',
  field: 'title' | 'fullName',
  id: number | undefined,
  text: string | undefined,
): Promise<T> {
  if (!id && !text) throw new ToolError(`Provide an ID or a ${field === 'title' ? 'title' : 'name'}`)
  const { docs } = await ctx.req.payload.find({
    collection,
    where: { and: [ctx.inWedding, id ? { id: { equals: id } } : { [field]: { like: text } }] },
    limit: 6,
    depth: 0,
    ...ctx.asUser,
  })
  if (docs.length === 0) throw new ToolError(`No matching ${collection === 'tasks' ? 'task' : 'guest'} found`)
  if (docs.length > 1) {
    const exact = docs.filter((d) => String((d as unknown as Record<string, unknown>)[field]).toLowerCase() === text?.toLowerCase())
    if (exact.length === 1) return exact[0] as unknown as T
    throw new ToolError(
      `Several matches: ${docs.map((d) => `${(d as unknown as Record<string, unknown>)[field]} (#${d.id})`).join(', ')}. Ask which one.`,
    )
  }
  return docs[0] as unknown as T
}

/* ------------------------------------------------------------------ */
/* Tools                                                               */
/* ------------------------------------------------------------------ */

export const weddingTools: MCPTool[] = [
  defineTool({
    name: 'getWeddingOverview',
    description:
      'Live snapshot of the wedding: date, days remaining, guest RSVP counts, venue status, task progress and Total Funding vs. Expenses. Call before answering general progress or budget questions.',
    shape: S.overviewShape,
    run: async (_args, ctx) => {
      const overview = await getWeddingOverview(ctx.req.payload, ctx.weddingId)
      return ctx.user.role === 'vendor' ? { ...overview, finances: 'Not available for vendor accounts' } : overview
    },
  }),

  /* ---------- Guests ---------- */
  defineTool({
    name: 'listGuests',
    description: 'List guests with RSVP, side, dietary needs, accommodation and table. Filter by RSVP status, side or search text.',
    shape: S.listGuestsShape,
    run: async ({ rsvpStatus, side, search, limit }, ctx) => {
      const and: Where[] = [ctx.inWedding]
      if (rsvpStatus) and.push({ rsvpStatus: { equals: rsvpStatus } })
      if (side) and.push({ side: { equals: side } })
      if (search) and.push({ or: [{ fullName: { like: search } }, { groupOrFamily: { like: search } }, { email: { like: search } }] })
      const res = await ctx.req.payload.find({ collection: 'guests', where: { and }, sort: 'fullName', limit, depth: 0, ...ctx.asUser })
      const all = await ctx.req.payload.find({ collection: 'guests', where: ctx.inWedding, limit: 5000, pagination: false, depth: 0, ...ctx.asUser })
      return {
        summary: summarizeGuests(all.docs),
        totalMatching: res.totalDocs,
        guests: res.docs.map((g) => ({
          id: g.id, fullName: g.fullName, side: g.side, group: g.groupOrFamily, type: g.guestType, rsvp: g.rsvpStatus,
          dietary: g.dietaryRestrictions, needsAccommodation: g.needsAccommodation, table: g.tableNumber, email: g.email,
        })),
      }
    },
  }),

  defineTool({
    name: 'addGuests',
    description:
      'Add one or more guests to the guest list. Guests whose name (or email) is already on the list are skipped and reported.',
    shape: S.addGuestsShape,
    run: async ({ guests }, ctx) => {
      const existing = await ctx.req.payload.find({
        collection: 'guests', where: ctx.inWedding, limit: 5000, pagination: false, depth: 0,
        select: { fullName: true, email: true }, ...ctx.asUser,
      })
      const names = new Set(existing.docs.map((g) => g.fullName.trim().toLowerCase()))
      const emails = new Set(existing.docs.map((g) => g.email?.toLowerCase()).filter(Boolean))
      const added: { id: number; fullName: string }[] = []
      const skipped: string[] = []
      const failed: { fullName: string; error: string }[] = []
      const notes: string[] = []
      for (const raw of guests) {
        const { data: g, ignored } = S.normalizeGuest(raw)
        const fullName = g.fullName ?? raw.fullName
        if (ignored.length) notes.push(`${fullName}: ignored ${ignored.join(', ')}`)
        const key = fullName.trim().toLowerCase()
        if (names.has(key) || (g.email && emails.has(g.email))) {
          skipped.push(fullName)
          continue
        }
        try {
          const doc = await ctx.req.payload.create({
            collection: 'guests',
            data: { ...g, fullName, wedding: ctx.weddingId },
            ...ctx.asUser,
          })
          names.add(key)
          if (g.email) emails.add(g.email)
          added.push({ id: doc.id, fullName: doc.fullName })
        } catch (error) {
          failed.push({ fullName, error: error instanceof Error ? error.message : 'Could not save' })
        }
      }
      return {
        ok: failed.length === 0,
        added,
        skipped,
        skippedReason: skipped.length ? 'Already on the guest list' : undefined,
        failed: failed.length ? failed : undefined,
        notes: notes.length ? notes : undefined,
      }
    },
  }),

  defineTool({
    name: 'updateGuest',
    description: 'Update a guest found by ID or name: RSVP, dietary needs, table, side, accommodation, contact details, etc.',
    shape: S.updateGuestShape,
    run: async ({ guestId, name, changes }, ctx) => {
      const { data, ignored } = S.normalizeGuest(changes)
      if (Object.keys(data).length === 0) {
        throw new ToolError(ignored.length ? `Couldn't understand: ${ignored.join(', ')}` : 'Nothing to change')
      }
      const guest = await findOne<{ id: number }>(ctx, 'guests', 'fullName', guestId, name)
      const doc = await ctx.req.payload.update({ collection: 'guests', id: guest.id, data, ...ctx.asUser })
      return {
        ok: true, id: doc.id, fullName: doc.fullName, rsvp: doc.rsvpStatus, table: doc.tableNumber,
        notes: ignored.length ? `Ignored ${ignored.join(', ')}` : undefined,
      }
    },
  }),

  /* ---------- Tasks ---------- */
  defineTool({
    name: 'listTasks',
    description: 'List checklist tasks with status, category, phase, due date and subtask progress. Use dueWithinDays to find what to tackle soon.',
    shape: S.listTasksShape,
    run: async ({ status, category, timelinePhase, dueWithinDays, search, limit }, ctx) => {
      const and: Where[] = [ctx.inWedding]
      if (status) and.push({ status: { equals: status } })
      if (category) and.push({ category: { equals: category } })
      if (timelinePhase) and.push({ timelinePhase: { equals: timelinePhase } })
      if (search) and.push({ title: { like: search } })
      if (dueWithinDays !== undefined) {
        and.push({ status: { not_equals: 'done' } })
        and.push({ dueDate: { less_than_equal: new Date(Date.now() + dueWithinDays * 86_400_000).toISOString() } })
      }
      const res = await ctx.req.payload.find({ collection: 'tasks', where: { and }, sort: 'dueDate', limit, depth: 0, ...ctx.asUser })
      const today = new Date().toISOString()
      return {
        totalMatching: res.totalDocs,
        tasks: res.docs.map((t) => ({
          id: t.id, title: t.title, status: t.status, category: t.category, phase: t.timelinePhase,
          dueDate: t.dueDate?.slice(0, 10), overdue: Boolean(t.status !== 'done' && t.dueDate && t.dueDate < today),
          subtasks: (t.subtasks ?? []).map((s) => ({ label: s.label, done: Boolean(s.done) })),
        })),
      }
    },
  }),

  defineTool({
    name: 'addTask',
    description: 'Create a checklist task, optionally with subtasks, a due date and notes.',
    shape: S.addTaskShape,
    run: async ({ title, category, timelinePhase, status, dueDate, subtasks, notes, assignToMe }, ctx) => {
      // Repeated chat messages shouldn't create duplicate open tasks
      const existing = await ctx.req.payload.find({
        collection: 'tasks',
        where: { and: [ctx.inWedding, { title: { equals: title } }, { status: { not_equals: 'done' } }] },
        limit: 1,
        depth: 0,
        ...ctx.asUser,
      })
      if (existing.docs[0]) {
        return { ok: true, alreadyExisted: true, id: existing.docs[0].id, title, note: 'An open task with this title already exists; use updateTask to change it.' }
      }
      const doc = await ctx.req.payload.create({
        collection: 'tasks',
        data: {
          wedding: ctx.weddingId, title, category, timelinePhase, status,
          dueDate: toISO(dueDate),
          subtasks: subtasks?.map((label) => ({ label, done: false })),
          description: notes ? plainTextToLexical(notes) : undefined,
          assignedTo: assignToMe ? [ctx.user.id] : undefined,
        },
        ...ctx.asUser,
      })
      return { ok: true, id: doc.id, title: doc.title, dueDate: doc.dueDate?.slice(0, 10) }
    },
  }),

  defineTool({
    name: 'updateTask',
    description: 'Update a task found by ID or title: change status, due date, category or phase, rename it, add subtasks or tick subtasks off.',
    shape: S.updateTaskShape,
    run: async ({ taskId, title, status, dueDate, category, timelinePhase, addSubtasks, completeSubtasks, rename }, ctx) => {
      const task = await findOne<{ id: number; subtasks?: { id?: string | null; label: string; done?: boolean | null }[] | null }>(
        ctx, 'tasks', 'title', taskId, title,
      )
      let subtasks = task.subtasks ?? []
      if (completeSubtasks?.length) {
        const wanted = completeSubtasks.map((s) => s.toLowerCase())
        subtasks = subtasks.map((s) => (wanted.some((w) => s.label.toLowerCase().includes(w)) ? { ...s, done: true } : s))
      }
      if (addSubtasks?.length) subtasks = [...subtasks, ...addSubtasks.map((label) => ({ label, done: false }))]

      const doc = await ctx.req.payload.update({
        collection: 'tasks',
        id: task.id,
        data: {
          ...(status && { status }),
          ...(dueDate && { dueDate: toISO(dueDate) }),
          ...(category && { category }),
          ...(timelinePhase && { timelinePhase }),
          ...(rename && { title: rename }),
          ...((addSubtasks?.length || completeSubtasks?.length) && { subtasks }),
        },
        ...ctx.asUser,
      })
      return {
        ok: true, id: doc.id, title: doc.title, status: doc.status,
        subtasks: (doc.subtasks ?? []).map((s) => ({ label: s.label, done: Boolean(s.done) })),
      }
    },
  }),

  /* ---------- Budget & funding ---------- */
  defineTool({
    name: 'listBudget',
    description: 'List budget entries: expenses (estimated, actual, paid, remaining, status) and funding contributions (pledged, received).',
    shape: S.listBudgetShape,
    run: async ({ entryType, category }, ctx) => {
      const and: Where[] = [ctx.inWedding]
      if (entryType) and.push({ entryType: { equals: entryType } })
      if (category) and.push({ category: { equals: category } })
      const res = await ctx.req.payload.find({ collection: 'budget-items', where: { and }, limit: 500, pagination: false, depth: 0, ...ctx.asUser })
      return {
        entries: res.docs.map((b) =>
          b.entryType === 'fund'
            ? { id: b.id, type: 'fund', title: b.title, source: b.fundingSource, status: b.fundingStatus, pledged: b.pledgedAmount ?? 0, received: b.receivedAmount ?? 0 }
            : { id: b.id, type: 'expense', title: b.title, category: b.category, estimated: b.estimatedCost ?? 0, actual: b.actualCost ?? 0, paid: b.paidAmount ?? 0, remaining: b.remainingBalance ?? 0, status: b.paymentStatus, dueDate: b.dueDate?.slice(0, 10) },
        ),
      }
    },
  }),

  defineTool({
    name: 'logFunding',
    description:
      'Record money from a contributor (Groom, Bride, parents, sponsors, gifts…). By default amounts are ADDED to that contributor’s existing entry; use mode "set" to replace them.',
    shape: S.logFundingShape,
    run: async ({ fundingSource, pledgedAmount, receivedAmount, fundingStatus, mode, notes }, ctx) => {
      if (pledgedAmount === undefined && receivedAmount === undefined && !fundingStatus) {
        throw new ToolError('Provide a pledged or received amount, or a status')
      }
      const { docs } = await ctx.req.payload.find({
        collection: 'budget-items',
        where: { and: [ctx.inWedding, { entryType: { equals: 'fund' } }, { fundingSource: { equals: fundingSource } }] },
        limit: 1, depth: 0, ...ctx.asUser,
      })
      const current = docs[0]
      const next = (prev: number | null | undefined, v: number | undefined) =>
        v === undefined ? (prev ?? undefined) : mode === 'add' ? (prev ?? 0) + v : v

      let pledged = next(current?.pledgedAmount, pledgedAmount)
      const received = next(current?.receivedAmount, receivedAmount)
      if (received !== undefined && (pledged ?? 0) < received) pledged = received // received money is at least pledged
      const status =
        fundingStatus ??
        (received && pledged && received >= pledged ? 'Received in Account' : received ? 'Partially Received' : current?.fundingStatus ?? 'Pledged')

      const data = { pledgedAmount: pledged, receivedAmount: received, fundingStatus: status, ...(notes && { notes }) }
      const doc = current
        ? await ctx.req.payload.update({ collection: 'budget-items', id: current.id, data, ...ctx.asUser })
        : await ctx.req.payload.create({
            collection: 'budget-items',
            data: { ...data, wedding: ctx.weddingId, entryType: 'fund', fundingSource, title: `Contribution — ${fundingSource}` },
            ...ctx.asUser,
          })
      return { ok: true, id: doc.id, fundingSource, pledged: doc.pledgedAmount ?? 0, received: doc.receivedAmount ?? 0, status: doc.fundingStatus, updatedExisting: Boolean(current) }
    },
  }),

  defineTool({
    name: 'logExpense',
    description:
      'Create or update an expense. Matches an existing expense by expenseId or exact title; otherwise creates one (category required). Use addPayment for a new payment on top of what was paid.',
    shape: S.logExpenseShape,
    run: async ({ expenseId, title, category, estimatedCost, actualCost, paidAmount, addPayment, paymentStatus, dueDate, notes }, ctx) => {
      const { docs } = await ctx.req.payload.find({
        collection: 'budget-items',
        where: { and: [ctx.inWedding, { entryType: { equals: 'expense' } }, expenseId ? { id: { equals: expenseId } } : { title: { equals: title } }] },
        limit: 1, depth: 0, ...ctx.asUser,
      })
      const current = docs[0]
      if (!current && !category) throw new ToolError('New expenses need a category')

      const paid = addPayment !== undefined ? (current?.paidAmount ?? paidAmount ?? 0) + addPayment : paidAmount
      const committed = actualCost ?? current?.actualCost ?? estimatedCost ?? current?.estimatedCost ?? 0
      const status =
        paymentStatus ??
        (paid === undefined ? undefined : paid <= 0 ? 'Unpaid' : committed > 0 && paid >= committed ? 'Paid in Full' : 'Partially Paid')

      const data = {
        ...(category && { category }),
        ...(estimatedCost !== undefined && { estimatedCost }),
        ...(actualCost !== undefined && { actualCost }),
        ...(paid !== undefined && { paidAmount: paid }),
        ...(status && { paymentStatus: status }),
        ...(dueDate && { dueDate: toISO(dueDate) }),
        ...(notes && { notes }),
      }
      const doc = current
        ? await ctx.req.payload.update({ collection: 'budget-items', id: current.id, data, ...ctx.asUser })
        : await ctx.req.payload.create({
            collection: 'budget-items',
            data: { ...data, wedding: ctx.weddingId, entryType: 'expense', title, category },
            ...ctx.asUser,
          })
      return {
        ok: true, id: doc.id, title: doc.title, category: doc.category,
        estimated: doc.estimatedCost ?? 0, actual: doc.actualCost ?? 0, paid: doc.paidAmount ?? 0,
        remaining: doc.remainingBalance ?? 0, status: doc.paymentStatus, updatedExisting: Boolean(current),
      }
    },
  }),

  /* ---------- Venues & timeline ---------- */
  defineTool({
    name: 'compareVenues',
    description:
      'All venues for this wedding with capacity, pricing, cake-cutting fees, corkage, outdoor ceremony cost, decoration policy, check-in times and guest room discounts.',
    shape: S.compareVenuesShape,
    run: async (_args, ctx) => {
      const { docs } = await ctx.req.payload.find({
        collection: 'locations', where: ctx.inWedding, depth: 0, limit: 100, pagination: false,
        select: {
          name: true, venueType: true, city: true, status: true, rating: true,
          minGuests: true, maxGuests: true, pricePerPerson: true, venueRentalFee: true, pricingNotes: true,
          hasCakeCuttingFee: true, cakeCuttingFeeDetails: true, outsideAlcoholAllowed: true, corkageFeePerBottle: true,
          menuTastingTiming: true, hasOutdoorCeremonySpace: true, outdoorCeremonyCost: true,
          decorationIncluded: true, decorationDetails: true, worksWithProDecorators: true,
          contractSigned: true, finalGuestCountDeadline: true, checkInTime: true,
          hasGuestAccommodationDiscount: true, accommodationDiscountDetails: true,
        },
        ...ctx.asUser,
      })
      return { count: docs.length, venues: docs }
    },
  }),

  defineTool({
    name: 'getTimeline',
    description: 'The day-of run-of-show, in time order.',
    shape: S.getTimelineShape,
    run: async (_args, ctx) => {
      const { docs } = await ctx.req.payload.find({
        collection: 'wedding-timeline', where: ctx.inWedding, sort: 'timeSlot', depth: 0, limit: 100, pagination: false,
        select: { timeSlot: true, title: true, locationArea: true, audience: true, notes: true, responsibleUser: true },
        ...ctx.asUser,
      })
      return { items: docs.map((d) => ({ ...d, responsibleUser: relId(d.responsibleUser) })) }
    },
  }),

  defineTool({
    name: 'addTimelineItem',
    description: 'Add an item to the day-of timeline (e.g. "17:30 First look photos").',
    shape: S.addTimelineItemShape,
    run: async (args, ctx) => {
      const { weddingId: _w, ...data } = args
      const doc = await ctx.req.payload.create({ collection: 'wedding-timeline', data: { ...data, wedding: ctx.weddingId }, ...ctx.asUser })
      return { ok: true, id: doc.id, timeSlot: doc.timeSlot, title: doc.title }
    },
  }),
]
