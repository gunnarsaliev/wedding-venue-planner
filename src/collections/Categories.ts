import type { CollectionConfig } from 'payload'

import { superAdminOnly } from '../access/workspaceAccess'
import { slugField } from '../fields/slug'
import { revalidateTags } from '../lib/cache/hooks'
import { cacheTags } from '../lib/cache/tags'

/** Blog categories, localized (en/bg). Public to read; managed by super admins. */
export const Categories: CollectionConfig = {
  slug: 'categories',
  labels: {
    singular: { en: 'Category', bg: 'Категория' },
    plural: { en: 'Categories', bg: 'Категории' },
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', 'updatedAt'],
    listSearchableFields: ['title', 'slug'],
    group: { en: 'Blog', bg: 'Блог' },
  },
  defaultSort: 'title',
  access: {
    read: () => true,
    create: superAdminOnly,
    update: superAdminOnly,
    delete: superAdminOnly,
  },
  hooks: revalidateTags(cacheTags.blog),
  fields: [
    {
      name: 'title',
      label: { en: 'Title', bg: 'Заглавие' },
      type: 'text',
      required: true,
      localized: true,
      admin: { placeholder: 'Venue Inspiration' },
    },
    slugField('categories', { localized: true }),
    {
      name: 'description',
      label: { en: 'Description', bg: 'Описание' },
      type: 'textarea',
      maxLength: 300,
      localized: true,
      admin: {
        description: { en: 'Optional intro shown on the category page.', bg: 'Незадължителен увод на страницата на категорията.' },
      },
    },
    {
      name: 'posts',
      label: { en: 'Posts', bg: 'Публикации' },
      type: 'join',
      collection: 'posts',
      on: 'categories',
      admin: { defaultColumns: ['title', '_status', 'updatedAt'] },
    },
  ],
}
