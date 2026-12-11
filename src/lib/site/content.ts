import 'server-only'

import { unstable_cache } from 'next/cache'
import type { Where } from 'payload'

import type { Locale } from '@/i18n/locales'
import { cacheTags } from '@/lib/cache/tags'
import { getPayloadClient } from '@/lib/session'
import type { Category, Faq, Media, Page, Post } from '@/payload-types'

/**
 * Public website content (pages, blog, FAQ), read anonymously so only
 * published documents come back, cached until a Payload hook expires the tag.
 */

export const POSTS_PER_PAGE = 9

const anon = { overrideAccess: false, draft: false } as const

export const getPage = (slug: string, locale: Locale) =>
  unstable_cache(
    async (): Promise<Page | null> => {
      const payload = await getPayloadClient()
      const res = await payload.find({ collection: 'pages', where: { slug: { equals: slug } }, limit: 1, depth: 0, locale, ...anon })
      return res.docs[0] ?? null
    },
    ['site-page', slug, locale],
    { tags: [cacheTags.pages] },
  )()

export const listPages = unstable_cache(
  async () => {
    const payload = await getPayloadClient()
    const res = await payload.find({ collection: 'pages', pagination: false, depth: 0, select: { slug: true, updatedAt: true }, ...anon })
    return res.docs.map((d) => ({ slug: d.slug, updatedAt: d.updatedAt }))
  },
  ['site-pages-list'],
  { tags: [cacheTags.pages] },
)

export const getFaqs = (locale: Locale) =>
  unstable_cache(
    async (): Promise<Faq[]> => {
      const payload = await getPayloadClient()
      const res = await payload.find({ collection: 'faqs', sort: 'order', pagination: false, depth: 0, locale, overrideAccess: false })
      return res.docs
    },
    ['site-faqs', locale],
    { tags: [cacheTags.faqs] },
  )()

export type PostCard = Pick<Post, 'id' | 'title' | 'slug' | 'excerpt' | 'createdAt' | 'updatedAt'> & {
  featuredImage: Media | null
  categories: Pick<Category, 'id' | 'title' | 'slug'>[]
}

const toCard = (p: Post): PostCard => ({
  id: p.id,
  title: p.title,
  slug: p.slug,
  excerpt: p.excerpt,
  createdAt: p.createdAt,
  updatedAt: p.updatedAt,
  featuredImage: typeof p.featuredImage === 'object' ? (p.featuredImage ?? null) : null,
  categories: (p.categories ?? []).filter((c): c is Category => typeof c === 'object' && c !== null).map(({ id, title, slug }) => ({ id, title, slug })),
})

export const getPosts = ({ locale, page = 1, categoryId }: { locale: Locale; page?: number; categoryId?: number }) =>
  unstable_cache(
    async () => {
      const payload = await getPayloadClient()
      const where: Where = categoryId ? { categories: { in: [categoryId] } } : {}
      const res = await payload.find({ collection: 'posts', where, sort: '-createdAt', limit: POSTS_PER_PAGE, page, depth: 1, locale, ...anon })
      return { docs: res.docs.map(toCard), page: res.page ?? 1, totalPages: res.totalPages }
    },
    ['site-posts', locale, String(page), String(categoryId ?? '')],
    { tags: [cacheTags.blog] },
  )()

/** A post by its slug in `locale`; also reports its slug in every language (for hreflang / language switch). */
export const getPost = (slug: string, locale: Locale) =>
  unstable_cache(
    async (): Promise<{ post: Post; slugs: Partial<Record<Locale, string>>; authorName: string | null } | { redirectTo: string } | null> => {
      const payload = await getPayloadClient()
      const res = await payload.find({ collection: 'posts', where: { slug: { equals: slug } }, limit: 1, depth: 1, locale, ...anon })
      const post = res.docs[0]
      if (post) {
        const all = await payload.findByID({ collection: 'posts', id: post.id, locale: 'all', depth: 0, select: { slug: true }, ...anon })
        // Users aren't publicly readable: look up only the byline name
        const authorId = typeof post.author === 'object' ? post.author?.id : post.author
        const author = authorId
          ? await payload.findByID({ collection: 'users', id: authorId, depth: 0, select: { name: true }, overrideAccess: true, disableErrors: true })
          : null
        return { post, slugs: (all.slug ?? {}) as unknown as Partial<Record<Locale, string>>, authorName: author?.name ?? null }
      }
      // A slug from the other language (e.g. after switching language): send to this language's slug
      for (const other of ['en', 'bg'] as const) {
        if (other === locale) continue
        const alt = await payload.find({ collection: 'posts', where: { slug: { equals: slug } }, limit: 1, depth: 0, locale: other, select: { slug: true }, ...anon })
        if (alt.docs[0]) {
          const here = await payload.findByID({ collection: 'posts', id: alt.docs[0].id, locale, depth: 0, select: { slug: true }, ...anon })
          if (here.slug && here.slug !== slug) return { redirectTo: here.slug }
        }
      }
      return null
    },
    ['site-post', slug, locale],
    { tags: [cacheTags.blog] },
  )()

export const listPostsForSitemap = unstable_cache(
  async () => {
    const payload = await getPayloadClient()
    const res = await payload.find({ collection: 'posts', pagination: false, depth: 0, locale: 'all', select: { slug: true, updatedAt: true }, ...anon })
    return res.docs.map((d) => ({ slugs: (d.slug ?? {}) as unknown as Partial<Record<Locale, string>>, updatedAt: d.updatedAt }))
  },
  ['site-posts-sitemap'],
  { tags: [cacheTags.blog] },
)

export const getCategories = (locale: Locale) =>
  unstable_cache(
    async (): Promise<Pick<Category, 'id' | 'title' | 'slug'>[]> => {
      const payload = await getPayloadClient()
      const res = await payload.find({ collection: 'categories', sort: 'title', pagination: false, depth: 0, locale, select: { title: true, slug: true } })
      return res.docs.map(({ id, title, slug }) => ({ id, title, slug }))
    },
    ['site-categories', locale],
    { tags: [cacheTags.blog] },
  )()

export const getCategory = (slug: string, locale: Locale) =>
  unstable_cache(
    async (): Promise<Category | null> => {
      const payload = await getPayloadClient()
      const res = await payload.find({ collection: 'categories', where: { slug: { equals: slug } }, limit: 1, depth: 0, locale })
      return res.docs[0] ?? null
    },
    ['site-category', slug, locale],
    { tags: [cacheTags.blog] },
  )()

export const listCategoriesForSitemap = unstable_cache(
  async () => {
    const payload = await getPayloadClient()
    const res = await payload.find({ collection: 'categories', pagination: false, depth: 0, locale: 'all', select: { slug: true, updatedAt: true } })
    return res.docs.map((d) => ({ slugs: (d.slug ?? {}) as unknown as Partial<Record<Locale, string>>, updatedAt: d.updatedAt }))
  },
  ['site-categories-sitemap'],
  { tags: [cacheTags.blog] },
)
