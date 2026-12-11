import type { Access, CollectionConfig } from 'payload'

import { appUser } from '../access/workspaceAccess'
import { weddingField } from '../fields/wedding'

/** Conversations are private: not even super admins or the couple can read someone else's. */
const ownChats: Access = ({ req }) => {
  const user = appUser(req.user)
  return user ? { user: { equals: user.id } } : false
}

/**
 * Saved conversations with Eve, one per chat, each about one wedding.
 * Written only by src/lib/chat/service.ts, which checks access to the wedding.
 */
export const EveChats: CollectionConfig = {
  slug: 'eve-chats',
  labels: { singular: { en: 'Eve chat', bg: 'Разговор с Ева' }, plural: { en: 'Eve chats', bg: 'Разговори с Ева' } },
  admin: { hidden: true, useAsTitle: 'title' },
  access: { read: ownChats, create: () => false, update: () => false, delete: ownChats },
  fields: [
    /** Random id used in the URL (/dashboard/chat/<chatId>). */
    { name: 'chatId', type: 'text', required: true, unique: true, index: true },
    { name: 'user', type: 'relationship', relationTo: 'users', required: true, index: true },
    weddingField(),
    { name: 'title', type: 'text', required: true },
    /** AI SDK `UIMessage[]` */
    { name: 'messages', type: 'json', required: true },
    { name: 'lastMessageAt', type: 'date', required: true, index: true },
  ],
}
