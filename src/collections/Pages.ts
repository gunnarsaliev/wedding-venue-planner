import type { Access, CollectionConfig } from 'payload'

import { isSuperAdmin, superAdminOnly } from '../access/workspaceAccess'
import { slugField } from '../fields/slug'
import { revalidateTags } from '../lib/cache/hooks'
import { cacheTags } from '../lib/cache/tags'

/** Super admins see drafts; everyone else only published pages. */
const readPages: Access = ({ req }) => (isSuperAdmin(req.user) ? true : { _status: { equals: 'published' } })

/** Slugs the website links to; renaming one of these takes the page offline. */
export const SITE_PAGE_SLUGS = ['about', 'terms', 'privacy'] as const
export type SitePageSlug = (typeof SITE_PAGE_SLUGS)[number]

/**
 * Website pages (About, Terms, Privacy…). Text and SEO are localized (en/bg);
 * the slug is shared, so /about and /bg/about show the same page.
 */
export const Pages: CollectionConfig = {
  slug: 'pages',
  labels: {
    singular: { en: 'Page', bg: 'Страница' },
    plural: { en: 'Pages', bg: 'Страници' },
  },
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'slug', '_status', 'updatedAt'],
    group: { en: 'Website', bg: 'Уебсайт' },
    description: {
      en: `The site shows pages with these slugs: ${SITE_PAGE_SLUGS.join(', ')}.`,
      bg: `Сайтът показва страниците с тези адреси: ${SITE_PAGE_SLUGS.join(', ')}.`,
    },
  },
  defaultSort: 'title',
  access: {
    read: readPages,
    readVersions: superAdminOnly,
    create: superAdminOnly,
    update: superAdminOnly,
    delete: superAdminOnly,
  },
  versions: { drafts: { autosave: { interval: 2000 } }, maxPerDoc: 25 },
  hooks: revalidateTags(cacheTags.pages),
  fields: [
    { name: 'title', label: { en: 'Title', bg: 'Заглавие' }, type: 'text', required: true, localized: true },
    slugField('pages'),
    {
      name: 'intro',
      label: { en: 'Intro', bg: 'Въведение' },
      type: 'textarea',
      maxLength: 400,
      localized: true,
      admin: { description: { en: 'Short lead shown under the title.', bg: 'Кратък текст под заглавието.' } },
    },
    { name: 'content', label: { en: 'Content', bg: 'Съдържание' }, type: 'richText', required: true, localized: true },
    {
      name: 'meta',
      label: { en: 'SEO', bg: 'SEO' },
      type: 'group',
      fields: [
        { name: 'title', label: { en: 'Meta title', bg: 'Мета заглавие' }, type: 'text', maxLength: 70, localized: true },
        {
          name: 'description',
          label: { en: 'Meta description', bg: 'Мета описание' },
          type: 'textarea',
          maxLength: 160,
          localized: true,
          admin: { description: { en: 'Defaults to the intro.', bg: 'По подразбиране – въведението.' } },
        },
      ],
    },
  ],
}
