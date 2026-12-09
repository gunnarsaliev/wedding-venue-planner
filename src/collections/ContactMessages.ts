import type { CollectionConfig } from 'payload'

import { superAdminOnly } from '../access/workspaceAccess'

/**
 * Messages from the public contact form. Only super admins can read them;
 * the form creates them server-side (see the contact page's server action).
 */
export const ContactMessages: CollectionConfig = {
  slug: 'contact-messages',
  labels: {
    singular: { en: 'Contact message', bg: 'Съобщение' },
    plural: { en: 'Contact messages', bg: 'Съобщения от контакт' },
  },
  admin: {
    useAsTitle: 'subject',
    defaultColumns: ['subject', 'name', 'email', 'status', 'createdAt'],
    listSearchableFields: ['name', 'email', 'subject', 'message'],
    group: { en: 'Website', bg: 'Уебсайт' },
  },
  defaultSort: '-createdAt',
  access: {
    read: superAdminOnly,
    create: superAdminOnly,
    update: superAdminOnly,
    delete: superAdminOnly,
  },
  fields: [
    { name: 'name', label: { en: 'Name', bg: 'Име' }, type: 'text', required: true },
    { name: 'email', label: { en: 'Email', bg: 'Имейл' }, type: 'email', required: true, index: true },
    { name: 'subject', label: { en: 'Subject', bg: 'Тема' }, type: 'text', required: true },
    { name: 'message', label: { en: 'Message', bg: 'Съобщение' }, type: 'textarea', required: true },
    {
      name: 'status',
      label: { en: 'Status', bg: 'Статус' },
      type: 'select',
      required: true,
      defaultValue: 'new',
      index: true,
      options: [
        { value: 'new', label: { en: 'New', bg: 'Ново' } },
        { value: 'read', label: { en: 'Read', bg: 'Прочетено' } },
        { value: 'replied', label: { en: 'Replied', bg: 'Отговорено' } },
        { value: 'spam', label: { en: 'Spam', bg: 'Спам' } },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'locale',
      label: { en: 'Site language', bg: 'Език на сайта' },
      type: 'text',
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'notes',
      label: { en: 'Internal notes', bg: 'Вътрешни бележки' },
      type: 'textarea',
      admin: { position: 'sidebar' },
    },
  ],
}
