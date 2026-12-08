import { z } from 'zod'

import { VENUE_TYPES } from '@/lib/venue-options'

const optionalText = (max = 300) =>
  z
    .string()
    .trim()
    .max(max, `Please keep this under ${max} characters`)
    .optional()
    .transform((v) => (v ? v : undefined))

const requiredText = (message: string, max = 200) =>
  z
    .string({ error: message })
    .trim()
    .min(1, message)
    .max(max, `Please keep this under ${max} characters`)

const optionalNumber = () =>
  z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ? Number(v.replace(/,/g, '')) : undefined))
    .pipe(
      z
        .number({ error: 'Please enter a valid number' })
        .min(0, 'Must be 0 or more')
        .max(100_000_000, 'That number looks too large')
        .optional(),
    )

const checkbox = () =>
  z
    .string()
    .optional()
    .transform((v) => v === 'on')

export const venueIntakeSchema = z
  .object({
    // Section 1 — Venue & contact
    name: requiredText('Please enter the venue name'),
    venueType: z.enum(VENUE_TYPES, { error: 'Please choose a venue type' }),
    city: requiredText('Please enter the city'),
    address: optionalText(300),
    website: optionalText(300)
      .refine((v) => !v || /^(https?:\/\/)?[\w-]+(\.[\w-]+)+([/?#].*)?$/i.test(v), {
        message: 'Please enter a valid website, e.g. www.venue.com',
      })
      .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v)),
    contactName: optionalText(150),
    contactEmail: optionalText(200).refine((v) => !v || z.email().safeParse(v).success, {
      message: 'Please enter a valid email address',
    }),
    contactPhone: optionalText(50).refine((v) => !v || /^[+()\d\s.-]{5,}$/.test(v), {
      message: 'Please enter a valid phone number',
    }),
    minGuests: optionalNumber().refine((v) => v === undefined || Number.isInteger(v), {
      message: 'Please enter a whole number',
    }),
    maxGuests: optionalNumber().refine((v) => v === undefined || Number.isInteger(v), {
      message: 'Please enter a whole number',
    }),
    pricePerPerson: optionalNumber(),
    venueRentalFee: optionalNumber(),

    // Section 2 — Food, alcohol & tasting
    hasCakeCuttingFee: checkbox(),
    cakeCuttingFeeDetails: optionalText(300),
    outsideAlcoholAllowed: checkbox(),
    corkageFeePerBottle: optionalText(300),
    menuTastingTiming: optionalText(300),

    // Section 3 — Ceremony & decoration
    hasOutdoorCeremonySpace: checkbox(),
    outdoorCeremonyCost: optionalText(300),
    decorationIncluded: checkbox(),
    decorationDetails: optionalText(2000),
    worksWithProDecorators: checkbox(),
    decoratorNotes: optionalText(2000),

    // Section 4 — Contracts & planning
    contractSigned: checkbox(),
    contractNotes: optionalText(4000),
    communicationMethod: optionalText(2000),
    finalGuestCountDeadline: optionalText(300),

    // Section 5 — Accommodation
    checkInTime: optionalText(100),
    hasGuestAccommodationDiscount: checkbox(),
    accommodationDiscountDetails: optionalText(300),
  })
  .superRefine((data, ctx) => {
    if (
      data.minGuests !== undefined &&
      data.maxGuests !== undefined &&
      data.maxGuests < data.minGuests
    ) {
      ctx.addIssue({
        code: 'custom',
        path: ['maxGuests'],
        message: 'Maximum guests must be at least the minimum',
      })
    }
  })
  // Drop detail answers whose yes/no toggle is off
  .transform((data) => ({
    ...data,
    cakeCuttingFeeDetails: data.hasCakeCuttingFee ? data.cakeCuttingFeeDetails : undefined,
    corkageFeePerBottle: data.outsideAlcoholAllowed ? data.corkageFeePerBottle : undefined,
    outdoorCeremonyCost: data.hasOutdoorCeremonySpace ? data.outdoorCeremonyCost : undefined,
    decorationDetails: data.decorationIncluded ? data.decorationDetails : undefined,
    decoratorNotes: data.worksWithProDecorators ? data.decoratorNotes : undefined,
    accommodationDiscountDetails: data.hasGuestAccommodationDiscount
      ? data.accommodationDiscountDetails
      : undefined,
  }))

export type VenueIntakeInput = z.output<typeof venueIntakeSchema>

export type VenueIntakeState =
  | { status: 'idle' }
  | {
      status: 'error'
      message: string
      fieldErrors: Partial<Record<string, string[]>>
      values: Record<string, string>
    }
  | { status: 'success'; venueName: string }
