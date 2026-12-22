export { VENUE_STATUSES, VENUE_TYPES } from './venue-options'
export type { VenueStatus, VenueType } from './venue-options'

export const USER_ROLES = ['super_admin', 'agency_planner', 'couple', 'coordinator', 'vendor'] as const
export type UserRole = (typeof USER_ROLES)[number]

export const CURRENCIES = ['EUR', 'BGN', 'USD', 'GBP'] as const
export type Currency = (typeof CURRENCIES)[number]

export const PRIORITIES = [
  { value: 'outdoor_ceremony', label: 'Outdoor Ceremony', hint: 'Vows under the open sky' },
  { value: 'civil_ceremony', label: 'Civil Ceremony', hint: 'Officiant, paperwork & registry' },
  { value: 'church_ceremony', label: 'Church Ceremony', hint: 'Religious ceremony & rehearsal' },
  { value: 'outside_alcohol', label: 'Outside Alcohol / Corkage', hint: 'Bring your own wine & spirits' },
  { value: 'accommodation_block', label: 'Guest Accommodation Block', hint: 'Room blocks & discounts' },
  { value: 'honeymoon', label: 'Honeymoon', hint: 'The first trip as newlyweds' },
  { value: 'wedding_games', label: 'Wedding Games & Program', hint: 'Traditions, games & entertainment' },
  { value: 'pro_decorations', label: 'Professional Decorations', hint: 'Florists & decor studios' },
] as const
export type Priority = (typeof PRIORITIES)[number]['value']

export const TASK_CATEGORIES = [
  'Venue & Ceremony',
  'Food, Cake & Bar',
  'Photo, Video & Music',
  'Florals, Decor & Print',
  'Attire & Beauty',
  'Guests & Program',
  'Logistics, Legal & Travel',
] as const
export type TaskCategory = (typeof TASK_CATEGORIES)[number]

export const TIMELINE_PHASES = [
  '9-12 Months Out',
  '6-8 Months Out',
  '3-5 Months Out',
  '1 Month Out',
  'Wedding Week',
] as const
export type TimelinePhase = (typeof TIMELINE_PHASES)[number]

/**
 * What each phase is about. The stored values are legacy names; the phases'
 * dates are fitted to each wedding's preparation time (src/lib/tasks/phases.ts).
 */
export const TIMELINE_PHASE_LABELS: Record<TimelinePhase, string> = {
  '9-12 Months Out': 'Foundations',
  '6-8 Months Out': 'Bookings & guests',
  '3-5 Months Out': 'The details',
  '1 Month Out': 'Final touches',
  'Wedding Week': 'Wedding week',
}

export const TASK_STATUSES = ['todo', 'in_progress', 'waiting', 'done'] as const
export type TaskStatus = (typeof TASK_STATUSES)[number]
export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  waiting: 'Waiting',
  done: 'Done',
}

/** Most urgent first: the order also drives "sort by priority". */
export const TASK_PRIORITIES = ['urgent', 'high', 'medium', 'low'] as const
export type TaskPriority = (typeof TASK_PRIORITIES)[number]
export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

/** One reaction per person per comment, from this set. */
export const COMMENT_REACTIONS = ['👍', '❤️', '🎉', '😂', '👀', '🙏'] as const

export const EXPENSE_CATEGORIES = [
  'Venue, Catering & Rooms',
  'Photo, Video & DJ',
  'Attire, Rings & Beauty',
  'Honeymoon',
  'Drinks & Wedding Cake',
  'Flowers, Decor & Stationery',
  'Ceremonies & Transport',
  'Entertainment, Games & Favors',
  'Legal, Fees & Contingencies',
  'Pre-Wedding & Thank-You Events',
] as const
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]

export const PAYMENT_STATUSES = ['Unpaid', 'Deposit Paid', 'Partially Paid', 'Paid in Full'] as const

export const FUNDING_SOURCES = [
  'Groom',
  'Bride',
  'Joint Couple Savings',
  "Groom's Parents",
  "Bride's Parents",
  'Extended Family / Sponsors',
  'Expected Monetary Gifts',
  'Other',
] as const
export type FundingSource = (typeof FUNDING_SOURCES)[number]

/** Contributors asked about during onboarding (step 2). */
export const ONBOARDING_FUNDING_SOURCES = [
  { key: 'groom', source: 'Groom' },
  { key: 'bride', source: 'Bride' },
  { key: 'groomsParents', source: "Groom's Parents" },
  { key: 'bridesParents', source: "Bride's Parents" },
  { key: 'joint', source: 'Joint Couple Savings' },
] as const satisfies ReadonlyArray<{ key: string; source: FundingSource }>

export const FUNDING_STATUSES = [
  'Pledged',
  'Partially Received',
  'Received in Account',
  'Paid Directly to Vendor',
] as const

export const GUEST_SIDES = ["Bride's Side", "Groom's Side", 'Mutual'] as const
export const RSVP_STATUSES = ['Pending', 'Attending', 'Declined'] as const
export const GUEST_TYPES = ['Adult', 'Child', 'Infant'] as const

export const VENDOR_CATEGORIES = [
  'Photographer',
  'Videographer',
  'DJ / Band',
  'Florist',
  'Decorator',
  'Cake / Baker',
  'Officiant',
  'Hair & Makeup',
  'Transport',
  'Stationery',
  'Other',
] as const

export const VENDOR_STATUSES = [
  'Researching',
  'Contacted',
  'Quote Received',
  'Shortlisted',
  'Contract Signed',
  'Paid in Full',
] as const

export const TIMELINE_AUDIENCES = ['Public Guest Program', 'Behind-the-Scenes Vendor Only'] as const
