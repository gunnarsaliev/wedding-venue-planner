import type { CollectionConfig } from 'payload'

import { assignDefaultWedding, workspaceCollectionAccess } from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'
import { VENUE_STATUSES, VENUE_TYPES } from '../lib/venue-options'

export const Locations: CollectionConfig = {
  slug: 'locations',
  labels: {
    singular: 'Venue',
    plural: 'Venues',
  },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'venueType', 'city', 'maxGuests', 'status', 'rating', 'wedding'],
    group: 'Planning',
    listSearchableFields: ['name', 'city', 'contactName'],
    description: 'Wedding venues: restaurants, resorts, hotels and estates.',
  },
  access: workspaceCollectionAccess(),
  hooks: {
    beforeValidate: [assignDefaultWedding],
  },
  fields: [
    weddingField(),
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Overview & Contact',
          fields: [
            { name: 'name', type: 'text', required: true },
            {
              type: 'row',
              fields: [
                {
                  name: 'venueType',
                  type: 'select',
                  required: true,
                  options: [...VENUE_TYPES],
                  admin: { width: '50%' },
                },
                { name: 'city', type: 'text', required: true, admin: { width: '50%' } },
              ],
            },
            { name: 'address', type: 'text' },
            { name: 'website', type: 'text' },
            {
              type: 'row',
              fields: [
                { name: 'contactName', type: 'text', admin: { width: '33%' } },
                { name: 'contactEmail', type: 'email', admin: { width: '33%' } },
                { name: 'contactPhone', type: 'text', admin: { width: '33%' } },
              ],
            },
            { name: 'gallery', type: 'upload', relationTo: 'media', hasMany: true },
          ],
        },
        {
          label: 'Capacity & Pricing',
          fields: [
            {
              type: 'row',
              fields: [
                { name: 'minGuests', type: 'number', min: 0, admin: { width: '50%' } },
                { name: 'maxGuests', type: 'number', min: 0, admin: { width: '50%' } },
              ],
            },
            {
              type: 'row',
              fields: [
                {
                  name: 'pricePerPerson',
                  type: 'number',
                  min: 0,
                  admin: { width: '50%', description: 'Average menu/cover price per guest' },
                },
                {
                  name: 'venueRentalFee',
                  type: 'number',
                  min: 0,
                  admin: { width: '50%', description: 'Base venue hire fee if applicable' },
                },
              ],
            },
            { name: 'pricingNotes', type: 'textarea' },
          ],
        },
        {
          label: 'Food & Bar',
          fields: [
            {
              name: 'hasCakeCuttingFee',
              type: 'checkbox',
              label: 'Extra charge for cake cutting?',
            },
            {
              name: 'cakeCuttingFeeDetails',
              type: 'text',
              admin: { description: 'Fee amount or conditions' },
            },
            {
              name: 'outsideAlcoholAllowed',
              type: 'checkbox',
              label: 'Outside alcohol permitted?',
            },
            {
              name: 'corkageFeePerBottle',
              type: 'text',
              admin: { description: 'Corkage fee per bottle and rules' },
            },
            {
              name: 'menuTastingTiming',
              type: 'text',
              label: 'When can the menu be tasted?',
            },
          ],
        },
        {
          label: 'Ceremony & Decor',
          fields: [
            {
              name: 'hasOutdoorCeremonySpace',
              type: 'checkbox',
              label: 'Space available for outdoor/off-site ceremony?',
            },
            {
              name: 'outdoorCeremonyCost',
              type: 'text',
              label: 'Additional cost for outdoor/off-site ceremony',
            },
            {
              name: 'decorationIncluded',
              type: 'checkbox',
              label: 'Is decoration included?',
            },
            {
              name: 'decorationDetails',
              type: 'textarea',
              label: 'What decoration is included?',
            },
            {
              name: 'worksWithProDecorators',
              type: 'checkbox',
              label: 'Works with professional decoration companies?',
            },
            {
              name: 'decoratorNotes',
              type: 'textarea',
              label: 'Preferred decorators or rules',
            },
          ],
        },
        {
          label: 'Contracts & Planning',
          fields: [
            { name: 'contractSigned', type: 'checkbox', label: 'Is a contract signed?' },
            {
              name: 'contractNotes',
              type: 'textarea',
              label: 'Contract terms, deposit & cancellation notes',
            },
            {
              name: 'communicationMethod',
              type: 'textarea',
              label:
                'How is communication handled during the planning phase?',
            },
            {
              name: 'finalGuestCountDeadline',
              type: 'text',
              label: 'By when must the final guest count be provided?',
            },
          ],
        },
        {
          label: 'Accommodation',
          fields: [
            { name: 'checkInTime', type: 'text', label: 'At what time can we check in?' },
            {
              name: 'hasGuestAccommodationDiscount',
              type: 'checkbox',
              label: 'Discount on accommodation for guests?',
            },
            {
              name: 'accommodationDiscountDetails',
              type: 'text',
              label: 'Discount percentage, room block rules, or rates',
            },
          ],
        },
        {
          label: 'Status',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'status',
                  type: 'select',
                  defaultValue: 'Inquiry Sent',
                  options: [...VENUE_STATUSES],
                  index: true,
                  admin: { width: '50%' },
                },
                {
                  name: 'rating',
                  type: 'number',
                  min: 1,
                  max: 5,
                  admin: { width: '50%', description: '1 (poor) – 5 (excellent)' },
                },
              ],
            },
            { name: 'internalNotes', type: 'textarea' },
          ],
        },
      ],
    },
  ],
}
