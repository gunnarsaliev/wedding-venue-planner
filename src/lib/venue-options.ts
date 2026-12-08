export const VENUE_TYPES = [
  'Restaurant',
  'Wedding Resort',
  'Hotel',
  'Estate / Winery',
  'Other',
] as const

export const VENUE_STATUSES = [
  'Inquiry Sent',
  'Visited',
  'Proposal Received',
  'Shortlisted',
  'Booked',
  'Rejected',
] as const

export type VenueType = (typeof VENUE_TYPES)[number]
export type VenueStatus = (typeof VENUE_STATUSES)[number]
