import type { Access, CollectionBeforeChangeHook, CollectionConfig } from 'payload'

import { appUser, isSuperAdmin, superAdminOnly } from '../access/workspaceAccess'
import { slugField } from '../fields/slug'
import { revalidateTags } from '../lib/cache/hooks'
import { cacheTags } from '../lib/cache/tags'

/** Super admins see drafts; everyone else only published posts. */
const readPosts: Access = ({ req }) => {
  if (isSuperAdmin(req.user)) return true
  return { _status: { equals: 'published' } }
}

/** New posts are credited to the super admin who creates them, unless chosen by hand. */
const setAuthor: CollectionBeforeChangeHook = ({ data, req, operation }) => {
  const user = appUser(req.user)
  if (operation === 'create' && !data.author && user && isSuperAdmin(user)) data.author = user.id
  return data
}

/**
 * Blog posts. Text, slug and SEO are localized (en/bg; Bulgarian falls back to
 * English when empty); image, categories and author are shared. Authors are
 * super admins for now.
 */
export const Posts: CollectionConfig = {
  slug: 'posts',
  labels: {
    singular: { en: 'Post', bg: 'Публикация' },
    plural: { en: 'Posts', bg: 'Публикации' },
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'categories', '_status', 'updatedAt'],
    listSearchableFields: ['title', 'slug', 'excerpt'],
    group: { en: 'Blog', bg: 'Блог' },
  },
  defaultSort: '-createdAt',
  access: {
    read: readPosts,
    readVersions: superAdminOnly,
    create: superAdminOnly,
    update: superAdminOnly,
    delete: superAdminOnly,
  },
  versions: {
    drafts: { autosave: { interval: 2000 } },
    maxPerDoc: 25,
  },
  hooks: { beforeChange: [setAuthor], ...revalidateTags(cacheTags.blog) },
  fields: [
    {
      name: 'title',
      label: { en: 'Title', bg: 'Заглавие' },
      type: 'text',
      required: true,
      localized: true,
      admin: { placeholder: 'How to compare venue corkage fees' },
    },
    slugField('posts', { localized: true }),
    {
      name: 'excerpt',
      label: { en: 'Excerpt', bg: 'Кратко описание' },
      type: 'textarea',
      maxLength: 320,
      localized: true,
      admin: {
        description: {
          en: 'Answer first: the article’s main answer in 1–2 sentences. Shown under the title and on cards; search and AI assistants often quote it.',
          bg: 'Първо отговорът: основният отговор на статията в 1–2 изречения. Показва се под заглавието и в картите; търсачките и AI асистентите често го цитират.',
        },
      },
    },
    { name: 'featuredImage', label: { en: 'Featured image', bg: 'Основно изображение' }, type: 'upload', relationTo: 'media' },
    { name: 'content', label: { en: 'Content', bg: 'Съдържание' }, type: 'richText', required: true, localized: true },
    {
      name: 'categories',
      label: { en: 'Categories', bg: 'Категории' },
      type: 'relationship',
      relationTo: 'categories',
      hasMany: true,
      index: true,
      admin: { position: 'sidebar' },
    },
    {
      name: 'author',
      label: { en: 'Author', bg: 'Автор' },
      type: 'relationship',
      relationTo: 'users',
      filterOptions: { role: { equals: 'super_admin' } },
      admin: { position: 'sidebar', description: { en: 'A super admin. Defaults to you.', bg: 'Супер администратор. По подразбиране – вие.' } },
    },
    {
      name: 'meta',
      label: { en: 'SEO', bg: 'SEO' },
      type: 'group',
      fields: [
        {
          name: 'title',
          label: { en: 'Meta title', bg: 'Мета заглавие' },
          type: 'text',
          maxLength: 70,
          localized: true,
          admin: { description: { en: 'Defaults to the post title.', bg: 'По подразбиране – заглавието.' } },
        },
        {
          name: 'description',
          label: { en: 'Meta description', bg: 'Мета описание' },
          type: 'textarea',
          maxLength: 160,
          localized: true,
          admin: { description: { en: 'Defaults to the excerpt.', bg: 'По подразбиране – краткото описание.' } },
        },
      ],
    },
  ],
}
