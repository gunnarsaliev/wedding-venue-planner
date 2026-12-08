import type { Payload } from 'payload'

import type { BudgetItem, Guest, Location, Task, Wedding } from '@/payload-types'

import { summarizeFinances, type FinanceSummary } from './finance'

export type WeddingOverview = {
  wedding: Pick<Wedding, 'id' | 'title' | 'slug' | 'weddingDate' | 'city' | 'estimatedGuests' | 'currency' | 'selectedPriorities'>
  daysRemaining: number | null
  guests: { total: number; attending: number; pending: number; declined: number; dietary: number; needsAccommodation: number }
  venues: { total: number; byStatus: Record<string, number>; booked: string[] }
  tasks: { total: number; done: number; inProgress: number; waiting: number; overdue: number; percentComplete: number }
  finances: FinanceSummary
}

export function daysUntil(date: string | null | undefined): number | null {
  if (!date) return null
  const ms = new Date(date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)
  return Math.round(ms / 86_400_000)
}

export function summarizeGuests(guests: Pick<Guest, 'rsvpStatus' | 'dietaryRestrictions' | 'needsAccommodation'>[]) {
  return {
    total: guests.length,
    attending: guests.filter((g) => g.rsvpStatus === 'Attending').length,
    pending: guests.filter((g) => !g.rsvpStatus || g.rsvpStatus === 'Pending').length,
    declined: guests.filter((g) => g.rsvpStatus === 'Declined').length,
    dietary: guests.filter((g) => g.rsvpStatus !== 'Declined' && g.dietaryRestrictions?.trim()).length,
    needsAccommodation: guests.filter((g) => g.rsvpStatus !== 'Declined' && g.needsAccommodation).length,
  }
}

export function summarizeTasks(tasks: Pick<Task, 'status' | 'dueDate'>[]) {
  const today = new Date().toISOString()
  const done = tasks.filter((t) => t.status === 'done').length
  return {
    total: tasks.length,
    done,
    inProgress: tasks.filter((t) => t.status === 'in_progress').length,
    waiting: tasks.filter((t) => t.status === 'waiting').length,
    overdue: tasks.filter((t) => t.status !== 'done' && t.dueDate && t.dueDate < today).length,
    percentComplete: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
  }
}

/** Live workspace snapshot. Caller must have verified access to `weddingId`. */
export async function getWeddingOverview(payload: Payload, weddingId: number): Promise<WeddingOverview> {
  const where = { wedding: { equals: weddingId } }
  const [wedding, guests, venues, tasks, budget] = await Promise.all([
    payload.findByID({ collection: 'weddings', id: weddingId, depth: 0, overrideAccess: true }),
    payload.find({ collection: 'guests', where, limit: 5000, pagination: false, depth: 0, overrideAccess: true, select: { rsvpStatus: true, dietaryRestrictions: true, needsAccommodation: true } }),
    payload.find({ collection: 'locations', where, limit: 500, pagination: false, depth: 0, overrideAccess: true, select: { name: true, status: true } }),
    payload.find({ collection: 'tasks', where, limit: 2000, pagination: false, depth: 0, overrideAccess: true, select: { status: true, dueDate: true } }),
    payload.find({ collection: 'budget-items', where, limit: 2000, pagination: false, depth: 0, overrideAccess: true }),
  ])

  const byStatus: Record<string, number> = {}
  for (const v of venues.docs as Pick<Location, 'name' | 'status'>[]) {
    const s = v.status || 'Inquiry Sent'
    byStatus[s] = (byStatus[s] ?? 0) + 1
  }

  return {
    wedding: {
      id: wedding.id,
      title: wedding.title,
      slug: wedding.slug,
      weddingDate: wedding.weddingDate,
      city: wedding.city,
      estimatedGuests: wedding.estimatedGuests,
      currency: wedding.currency,
      selectedPriorities: wedding.selectedPriorities,
    },
    daysRemaining: daysUntil(wedding.weddingDate),
    guests: summarizeGuests(guests.docs as Guest[]),
    venues: {
      total: venues.totalDocs,
      byStatus,
      booked: (venues.docs as Location[]).filter((v) => v.status === 'Booked').map((v) => v.name),
    },
    tasks: summarizeTasks(tasks.docs as Task[]),
    finances: summarizeFinances(budget.docs as BudgetItem[]),
  }
}
