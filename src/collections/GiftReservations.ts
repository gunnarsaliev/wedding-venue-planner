import type { Access, CollectionConfig } from 'payload'

import { isSuperAdmin } from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'
import { RESERVATION_STATUSES } from '../lib/gifts/logic'

const superAdminOnly: Access = ({ req }) => isSuperAdmin(req.user)

/**
 * Guests' gift reservations and fund pledges.
 *
 * Only super admins can read this collection directly: guests write through
 * public server actions, and the couple reads through the dashboard, which
 * strips names and messages while the wedding's gift list is in surprise mode.
 */
export const GiftReservations: CollectionConfig = {
  slug: 'gift-reservations',
  labels: { singular: { en: 'Gift reservation', bg: 'Резервация на подарък' }, plural: { en: 'Gift reservations', bg: 'Резервации на подаръци' } },
  admin: { useAsTitle: 'name', defaultColumns: ['gift', 'name', 'quantity', 'amount', 'status', 'wedding'], group: 'Guests & Day-Of' },
  access: { read: superAdminOnly, create: superAdminOnly, update: superAdminOnly, delete: superAdminOnly },
  fields: [
    weddingField(),
    { name: 'gift', type: 'relationship', relationTo: 'gifts', required: true, index: true },
    { name: 'guest', type: 'relationship', relationTo: 'guests', admin: { description: 'Set when reserved from a personal RSVP link.' } },
    {
      type: 'row',
      fields: [
        { name: 'name', type: 'text', required: true, maxLength: 120, admin: { width: '50%' } },
        { name: 'email', type: 'email', admin: { width: '50%' } },
      ],
    },
    {
      type: 'row',
      fields: [
        { name: 'quantity', type: 'number', min: 1, defaultValue: 1, admin: { width: '33%' } },
        { name: 'amount', type: 'number', min: 0, admin: { width: '33%', description: 'Fund pledges' } },
        { name: 'status', type: 'select', defaultValue: 'reserved', options: [...RESERVATION_STATUSES], admin: { width: '33%' } },
      ],
    },
    { name: 'message', type: 'textarea', maxLength: 500 },
    { name: 'thanked', type: 'checkbox', defaultValue: false },
    {
      name: 'token',
      type: 'text',
      required: true,
      index: true,
      admin: { readOnly: true, description: 'Lets the guest cancel or update their own reservation from the same device.' },
    },
  ],
}
