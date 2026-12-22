import 'server-only'

import type { Payload, PayloadRequest } from 'payload'

import {
  EXPENSE_CATEGORIES,
  ONBOARDING_FUNDING_SOURCES,
  type ExpenseCategory,
  type Priority,
  type TaskCategory,
  type TimelinePhase,
} from './constants'
import type { Locale } from '../i18n/locales'
import { SEED_BG } from './seedWeddingData.bg'

/* ------------------------------------------------------------------ */
/* Task checklist template                                             */
/* ------------------------------------------------------------------ */

type TaskTemplate = {
  title: string
  category: TaskCategory
  phase: TimelinePhase
  /** Days before the wedding the task is due. */
  daysBefore: number
  subtasks: string[]
  /** Only seeded when one of these priorities is selected. */
  requires?: Priority[]
}

export const TASK_TEMPLATES: TaskTemplate[] = [
  // 9–12 months out
  { title: 'Finances', category: 'Logistics, Legal & Travel', phase: '9-12 Months Out', daysBefore: 330, subtasks: ['Agree on the total budget', 'Confirm contributions from family', 'Open a shared wedding account or spreadsheet', 'Set aside a 10% contingency'] },
  { title: 'Venue', category: 'Venue & Ceremony', phase: '9-12 Months Out', daysBefore: 300, subtasks: ['Shortlist 3–5 venues', 'Send the venue questionnaire', 'Visit top venues', 'Compare cake-cutting, corkage & accommodation policies', 'Sign contract & pay deposit'] },
  { title: 'Photographer', category: 'Photo, Video & Music', phase: '9-12 Months Out', daysBefore: 290, subtasks: ['Review portfolios', 'Request quotes', 'Book & pay deposit'] },
  { title: 'Officiant booking', category: 'Venue & Ceremony', phase: '9-12 Months Out', daysBefore: 280, subtasks: ['Choose officiant', 'Confirm availability on the date', 'Book & confirm fee'] },
  { title: 'Civil ceremony', category: 'Logistics, Legal & Travel', phase: '9-12 Months Out', daysBefore: 270, requires: ['civil_ceremony'], subtasks: ['Check registry office requirements', 'Book the civil ceremony slot', 'Gather documents (IDs, birth certificates)', 'Choose witnesses'] },
  { title: 'Church ceremony', category: 'Venue & Ceremony', phase: '9-12 Months Out', daysBefore: 270, requires: ['church_ceremony'], subtasks: ['Meet the priest', 'Book church date & time', 'Complete pre-marriage requirements', 'Choose godparents / witnesses'] },
  { title: 'Outdoor ceremony setup', category: 'Venue & Ceremony', phase: '6-8 Months Out', daysBefore: 210, requires: ['outdoor_ceremony'], subtasks: ['Confirm outdoor space & extra cost with venue', 'Plan a rain backup', 'Arrange chairs, arch & sound'] },

  // 6–8 months out
  { title: 'Videographer', category: 'Photo, Video & Music', phase: '6-8 Months Out', daysBefore: 230, subtasks: ['Review showreels', 'Request quotes', 'Book & pay deposit'] },
  { title: 'DJ', category: 'Photo, Video & Music', phase: '6-8 Months Out', daysBefore: 220, subtasks: ['Shortlist DJs or bands', 'Share music style & must-play list', 'Book & pay deposit'] },
  { title: 'Accommodation', category: 'Logistics, Legal & Travel', phase: '6-8 Months Out', daysBefore: 200, requires: ['accommodation_block'], subtasks: ['Negotiate a room block & guest discount', 'Confirm check-in time', 'Share booking code with guests'] },
  { title: 'Decorations', category: 'Florals, Decor & Print', phase: '6-8 Months Out', daysBefore: 190, subtasks: ['Create a mood board', 'Confirm what the venue includes', 'Book a professional decorator'] },
  { title: 'Website/invitation form', category: 'Guests & Program', phase: '6-8 Months Out', daysBefore: 180, subtasks: ['Finalise guest list', 'Share the RSVP link', 'Send save-the-dates'] },
  { title: 'Honeymoon', category: 'Logistics, Legal & Travel', phase: '6-8 Months Out', daysBefore: 180, requires: ['honeymoon'], subtasks: ['Choose destination', 'Check passports & visas', 'Book flights & stay'] },

  // 3–5 months out
  { title: 'Menu tasting', category: 'Food, Cake & Bar', phase: '3-5 Months Out', daysBefore: 120, subtasks: ['Schedule tasting with venue', 'Choose menu & dietary alternatives', 'Confirm vendor meals'] },
  { title: 'Wedding cake', category: 'Food, Cake & Bar', phase: '3-5 Months Out', daysBefore: 110, subtasks: ['Cake tasting', 'Choose design & tiers', 'Confirm cake-cutting fee with venue'] },
  { title: 'Wine and drinks', category: 'Food, Cake & Bar', phase: '3-5 Months Out', daysBefore: 100, subtasks: ['Agree on bar package', 'Choose welcome drink', 'Plan quantities'] },
  { title: 'Outside alcohol & corkage', category: 'Food, Cake & Bar', phase: '3-5 Months Out', daysBefore: 95, requires: ['outside_alcohol'], subtasks: ['Confirm corkage fee per bottle', 'Order wine & spirits', 'Arrange delivery to venue'] },
  { title: 'Bouquet', category: 'Florals, Decor & Print', phase: '3-5 Months Out', daysBefore: 100, subtasks: ['Choose florist', 'Pick flowers & colours', 'Order boutonnieres & corsages'] },
  { title: 'Attire for bridesmaids / close family and friends', category: 'Attire & Beauty', phase: '3-5 Months Out', daysBefore: 120, subtasks: ['Choose colour palette', 'Share dress code', 'Order & schedule fittings'] },
  { title: 'Games and program', category: 'Guests & Program', phase: '3-5 Months Out', daysBefore: 90, requires: ['wedding_games'], subtasks: ['Choose traditions & games', 'Assign a host / MC', 'Prepare props'] },
  { title: 'Wedding dance', category: 'Guests & Program', phase: '3-5 Months Out', daysBefore: 90, subtasks: ['Choose the song', 'Book dance lessons', 'Rehearse'] },
  { title: 'Bachelorette/Bachelor party', category: 'Guests & Program', phase: '3-5 Months Out', daysBefore: 75, subtasks: ['Pick date', 'Choose activity & venue', 'Invite friends'] },

  // 1 month out
  { title: 'Signage', category: 'Florals, Decor & Print', phase: '1 Month Out', daysBefore: 35, subtasks: ['Welcome sign', 'Seating chart', 'Menu & table numbers'] },
  { title: 'Guest favors', category: 'Florals, Decor & Print', phase: '1 Month Out', daysBefore: 30, subtasks: ['Choose favors', 'Order & package', 'Add thank-you tags'] },
  { title: 'Wedding vows', category: 'Venue & Ceremony', phase: '1 Month Out', daysBefore: 28, subtasks: ['Draft vows', 'Rehearse out loud', 'Print a keepsake copy'] },
  { title: 'Final guest count', category: 'Guests & Program', phase: '1 Month Out', daysBefore: 21, subtasks: ['Chase pending RSVPs', 'Send final count to the venue', 'Finalise seating plan'] },
]

/* ------------------------------------------------------------------ */
/* Timeline template                                                   */
/* ------------------------------------------------------------------ */

const TIMELINE_TEMPLATE = [
  { timeSlot: '15:00', title: 'Guest Check-in & Welcome Drinks', locationArea: 'Main entrance' },
  { timeSlot: '16:00', title: 'Civil Ceremony', locationArea: 'Ceremony area' },
  { timeSlot: '17:00', title: 'Cocktail Hour', locationArea: 'Terrace' },
  { timeSlot: '18:30', title: 'Grand Entrance', locationArea: 'Reception hall' },
  { timeSlot: '19:00', title: 'Dinner', locationArea: 'Reception hall' },
  { timeSlot: '21:00', title: 'First Dance', locationArea: 'Dance floor' },
  { timeSlot: '22:30', title: 'Cake Cutting', locationArea: 'Reception hall' },
] as const

/* ------------------------------------------------------------------ */
/* Seeders                                                             */
/* ------------------------------------------------------------------ */

/** The earliest template offset: a full-length (about a year) preparation. */
const FULL_PLAN_DAYS = 330

/**
 * Due date for a template task. Offsets assume about a year of preparation;
 * a shorter engagement squeezes them proportionally into the time left
 * (keeping the order and spacing), never earlier than a week from today.
 */
function dueDateFor(weddingDate: string | null | undefined, daysBefore: number): string | undefined {
  if (!weddingDate) return undefined
  const wedding = new Date(weddingDate).getTime()
  const daysLeft = Math.floor((wedding - Date.now()) / 86_400_000)
  const available = Math.max(0, daysLeft - 7)
  const scale = Math.min(1, available / FULL_PLAN_DAYS)
  return new Date(wedding - Math.round(daysBefore * scale) * 86_400_000).toISOString()
}

type SeedArgs = {
  payload: Payload
  weddingId: number
  weddingDate?: string | null
  priorities?: string[] | null
  req?: PayloadRequest
  /** Language of the seeded free text (titles, subtasks); select values stay English. */
  locale?: Locale
}

/** Seed text in the wedding's language (falls back to English). */
const tr = (text: string, locale: Locale = 'en') => (locale === 'bg' ? (SEED_BG[text] ?? text) : text)

/** Already seeded in either language? (keeps re-runs idempotent after a language switch) */
const seeded = (have: Set<string> | Map<string, unknown>, text: string) =>
  have.has(text.toLowerCase()) || have.has(tr(text, 'bg').toLowerCase())

/** Creates the categorized checklist; skips titles that already exist (idempotent). */
export async function seedWeddingTasks({ payload, weddingId, weddingDate, priorities, req, locale }: SeedArgs) {
  const selected = new Set(priorities ?? [])
  const existing = await payload.find({
    collection: 'tasks',
    where: { wedding: { equals: weddingId } },
    select: { title: true },
    limit: 1000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
    req,
  })
  const have = new Set(existing.docs.map((t) => t.title.toLowerCase()))

  let created = 0
  for (const t of TASK_TEMPLATES) {
    if (seeded(have, t.title)) continue
    if (t.requires && !t.requires.some((p) => selected.has(p))) continue
    // Pro decorators need an extra subtask
    const subtasks =
      t.title === 'Decorations' && selected.has('pro_decorations')
        ? [...t.subtasks, 'Compare decor studio quotes']
        : t.subtasks
    await payload.create({
      collection: 'tasks',
      data: {
        wedding: weddingId,
        title: tr(t.title, locale),
        category: t.category,
        timelinePhase: t.phase,
        status: 'todo',
        dueDate: dueDateFor(weddingDate, t.daysBefore),
        subtasks: subtasks.map((label) => ({ label: tr(label, locale), done: false })),
      },
      overrideAccess: true,
      req,
    })
    created++
  }
  return created
}

/** Seeds the starter day-of run-of-show; skips titles that already exist. */
export async function seedWeddingTimeline({ payload, weddingId, priorities, req, locale }: SeedArgs) {
  const selected = new Set(priorities ?? [])
  const existing = await payload.find({
    collection: 'wedding-timeline',
    where: { wedding: { equals: weddingId } },
    select: { title: true },
    limit: 500,
    pagination: false,
    depth: 0,
    overrideAccess: true,
    req,
  })
  const have = new Set(existing.docs.map((t) => t.title.toLowerCase()))

  for (const item of TIMELINE_TEMPLATE) {
    let title: string = item.title
    if (title === 'Civil Ceremony' && selected.has('church_ceremony') && !selected.has('civil_ceremony')) {
      title = 'Church Ceremony'
    }
    if (seeded(have, title)) continue
    await payload.create({
      collection: 'wedding-timeline',
      data: {
        wedding: weddingId,
        timeSlot: item.timeSlot,
        title: tr(title, locale),
        locationArea: tr(item.locationArea, locale),
        audience: 'Public Guest Program',
      },
      overrideAccess: true,
      req,
    })
  }
}

export type FundingInput = Partial<Record<(typeof ONBOARDING_FUNDING_SOURCES)[number]['key'], number>>
export type CategoryTargets = Partial<Record<ExpenseCategory, number>>

/**
 * Creates contributor fund rows (pledged > 0) and one starter expense row per
 * category. Existing rows with the same title are updated, not duplicated.
 */
export async function seedWeddingBudget({
  payload,
  weddingId,
  funding,
  targets,
  req,
  locale,
}: SeedArgs & { funding: FundingInput; targets: CategoryTargets }) {
  const existing = await payload.find({
    collection: 'budget-items',
    where: { wedding: { equals: weddingId } },
    select: { title: true },
    limit: 1000,
    pagination: false,
    depth: 0,
    overrideAccess: true,
    req,
  })
  const byTitle = new Map(existing.docs.map((d) => [d.title.toLowerCase(), d.id]))

  for (const { key, source } of ONBOARDING_FUNDING_SOURCES) {
    const pledged = funding[key] ?? 0
    if (pledged <= 0) continue
    const title = `${tr('Contribution', locale)} — ${tr(source, locale)}`
    const data = {
      wedding: weddingId,
      title,
      entryType: 'fund' as const,
      fundingSource: source,
      fundingStatus: 'Pledged' as const,
      pledgedAmount: pledged,
    }
    const id = byTitle.get(title.toLowerCase()) ?? byTitle.get(`Contribution — ${source}`.toLowerCase())
    if (id) await payload.update({ collection: 'budget-items', id, data, overrideAccess: true, req })
    else await payload.create({ collection: 'budget-items', data, overrideAccess: true, req })
  }

  for (const category of EXPENSE_CATEGORIES) {
    const title = tr(category, locale)
    const estimate = targets[category] ?? 0
    const id = byTitle.get(title.toLowerCase()) ?? byTitle.get(category.toLowerCase())
    if (id) {
      if (estimate > 0) {
        await payload.update({ collection: 'budget-items', id, data: { estimatedCost: estimate }, overrideAccess: true, req })
      }
      continue
    }
    await payload.create({
      collection: 'budget-items',
      data: {
        wedding: weddingId,
        title,
        entryType: 'expense',
        category,
        estimatedCost: estimate,
        paymentStatus: 'Unpaid',
      },
      overrideAccess: true,
      req,
    })
  }
}
