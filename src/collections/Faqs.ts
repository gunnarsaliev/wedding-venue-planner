import type { CollectionConfig } from 'payload'

import { superAdminOnly } from '../access/workspaceAccess'
import { revalidateTags } from '../lib/cache/hooks'
import { cacheTags } from '../lib/cache/tags'

/** Frequently asked questions for the public FAQ page, localized (en/bg). */
export const Faqs: CollectionConfig = {
  slug: 'faqs',
  labels: {
    singular: { en: 'FAQ', bg: 'Въпрос' },
    plural: { en: 'FAQs', bg: 'Често задавани въпроси' },
  },
  admin: {
    useAsTitle: 'question',
    defaultColumns: ['question', 'topic', 'order', 'updatedAt'],
    group: { en: 'Website', bg: 'Уебсайт' },
  },
  defaultSort: 'order',
  access: {
    read: () => true,
    create: superAdminOnly,
    update: superAdminOnly,
    delete: superAdminOnly,
  },
  hooks: revalidateTags(cacheTags.faqs),
  fields: [
    { name: 'question', label: { en: 'Question', bg: 'Въпрос' }, type: 'text', required: true, localized: true },
    { name: 'answer', label: { en: 'Answer', bg: 'Отговор' }, type: 'richText', required: true, localized: true },
    {
      name: 'topic',
      label: { en: 'Topic', bg: 'Тема' },
      type: 'select',
      required: true,
      defaultValue: 'general',
      options: [
        { value: 'general', label: { en: 'General', bg: 'Общи' } },
        { value: 'planning', label: { en: 'Planning tools', bg: 'Инструменти за планиране' } },
        { value: 'guests', label: { en: 'Guests & RSVPs', bg: 'Гости и отговори' } },
        { value: 'account', label: { en: 'Account & privacy', bg: 'Профил и поверителност' } },
      ],
      admin: { position: 'sidebar' },
    },
    {
      name: 'order',
      label: { en: 'Order', bg: 'Подредба' },
      type: 'number',
      defaultValue: 100,
      index: true,
      admin: { position: 'sidebar', description: { en: 'Lower numbers show first.', bg: 'По-малките числа са по-напред.' } },
    },
  ],
}
