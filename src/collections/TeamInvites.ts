import type { CollectionConfig } from 'payload'

import { superAdminOnly } from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'
import { INVITE_ROLES } from '../lib/team/logic'

/**
 * Invitations to join a wedding, sent as private links (/join/<token>).
 *
 * Only super admins can read this collection directly: the Team page and the
 * join page go through src/lib/team/service.ts, which checks who is asking.
 * The link itself is never stored, only its hash.
 */
export const TeamInvites: CollectionConfig = {
  slug: 'team-invites',
  labels: { singular: { en: 'Team invite', bg: 'Покана за екипа' }, plural: { en: 'Team invites', bg: 'Покани за екипа' } },
  admin: { useAsTitle: 'email', defaultColumns: ['name', 'email', 'role', 'wedding', 'expiresAt', 'acceptedAt'], group: 'Workspace' },
  access: { read: superAdminOnly, create: superAdminOnly, update: superAdminOnly, delete: superAdminOnly },
  fields: [
    weddingField(),
    { name: 'name', type: 'text', required: true, maxLength: 120 },
    { name: 'email', type: 'email', required: true, index: true },
    { name: 'role', type: 'select', required: true, options: [...INVITE_ROLES] },
    { name: 'tokenHash', type: 'text', required: true, unique: true, index: true, hidden: true },
    { name: 'expiresAt', type: 'date', required: true },
    { name: 'acceptedAt', type: 'date', admin: { readOnly: true } },
    { name: 'acceptedBy', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
    { name: 'invitedBy', type: 'relationship', relationTo: 'users', admin: { readOnly: true } },
  ],
}
