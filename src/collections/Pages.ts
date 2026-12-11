import { APIError, type Access, type CollectionBeforeValidateHook, type CollectionConfig } from 'payload'

import { isSuperAdmin, superAdminOnly } from '../access/workspaceAccess'
import { slugField } from '../fields/slug'
import { revalidateTags } from '../lib/cache/hooks'
import { cacheTags } from '../lib/cache/tags'

/** Super admins see drafts; everyone else only published pages. */
const readPages: Access = ({ req }) => (isSuperAdmin(req.user) ? true : { _status: { equals: 'published' } })

/** Slugs the website links to; renaming one of these takes the page offline. */
export const SITE_PAGE_SLUGS = ['about', 'terms', 'privacy'] as const
export type SitePageSlug = (typeof SITE_PAGE_SLUGS)[number]

/** Top-level paths owned by the app: a page can't use them as its slug. */
export const RESERVED_PAGE_SLUGS = [
  'admin', 'api', 'blog', 'contact', 'dashboard', 'faq', 'join', 'onboarding', 'register', 'rsvp', 'submit-venue',
  'sitemap.xml', 'robots.txt', 'en', 'bg', 'og', 'icon.svg', 'llms.txt',
]

const rejectReservedSlug: CollectionBeforeValidateHook = ({ data }) => {
  if (data?.slug && RESERVED_PAGE_SLUGS.includes(String(data.slug))) {
    throw new APIError(`"${data.slug}" is used by the app. Choose another slug.`, 400, undefined, true)
  }
  return data
}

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
      en: `Every published page is live at /<slug> (and /bg/<slug>). The footer links to: ${SITE_PAGE_SLUGS.join(', ')}.`,
      bg: `Всяка публикувана страница е на /<slug> (и /bg/<slug>). Долното меню води към: ${SITE_PAGE_SLUGS.join(', ')}.`,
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
  hooks: { beforeValidate: [rejectReservedSlug], ...revalidateTags(cacheTags.pages) },
  fields: [
    { name: 'title', label: { en: 'Title', bg: 'Заглавие' }, type: 'text', required: true, localized: true },
    slugField('pages'),
    {
      name: 'intro',
      label: { en: 'Intro', bg: 'Въведение' },
      type: 'textarea',
      maxLength: 400,
      localized: true,
      admin: {
        description: {
          en: 'Answer first: 1–2 sentences that directly say what this page is about. Search and AI assistants often quote this.',
          bg: 'Първо отговорът: 1–2 изречения, които директно казват за какво е страницата. Търсачките и AI асистентите често я цитират.',
        },
      },
    },
    { name: 'content', label: { en: 'Content', bg: 'Съдържание' }, type: 'richText', required: true, localized: true },
    {
      name: 'showCta',
      label: { en: 'Show “Get started” banner', bg: 'Покажи банер „Започнете“' },
      type: 'checkbox',
      defaultValue: false,
      admin: {
        position: 'sidebar',
        description: { en: 'For landing pages: adds a sign-up call to action at the end.', bg: 'За рекламни страници: добавя призив за регистрация в края.' },
      },
    },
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
