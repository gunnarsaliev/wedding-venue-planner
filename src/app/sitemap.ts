import type { MetadataRoute } from 'next'

import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/i18n/locales'
import { absoluteUrl } from '@/lib/seo'
import { listCategoriesForSitemap, listPages, listPostsForSitemap } from '@/lib/site/content'

export const revalidate = 3600

type Entry = MetadataRoute.Sitemap[number]

/** One entry per language, each listing every language version (hreflang). */
function localized(hrefIn: (l: Locale) => string | null | undefined, extra: Omit<Entry, 'url' | 'alternates'>): Entry[] {
  const languages = Object.fromEntries(
    LOCALES.flatMap((l) => {
      const href = hrefIn(l)
      return href ? [[l, absoluteUrl(href, l)]] : []
    }),
  )
  const xDefault = hrefIn(DEFAULT_LOCALE)
  if (xDefault) languages['x-default'] = absoluteUrl(xDefault, DEFAULT_LOCALE)
  return LOCALES.flatMap((l) => {
    const href = hrefIn(l)
    return href ? [{ url: absoluteUrl(href, l), alternates: { languages }, ...extra }] : []
  })
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [pages, posts, categories] = await Promise.all([listPages(), listPostsForSitemap(), listCategoriesForSitemap()]).catch((err) => {
    console.error('[sitemap] could not load content', err)
    return [[], [], []] as [Awaited<ReturnType<typeof listPages>>, Awaited<ReturnType<typeof listPostsForSitemap>>, Awaited<ReturnType<typeof listCategoriesForSitemap>>]
  })

  const fixed: { href: string; priority: number; changeFrequency: Entry['changeFrequency'] }[] = [
    { href: '/', priority: 1, changeFrequency: 'weekly' },
    { href: '/register', priority: 0.8, changeFrequency: 'monthly' },
    { href: '/blog', priority: 0.8, changeFrequency: 'daily' },
    { href: '/faq', priority: 0.6, changeFrequency: 'monthly' },
    { href: '/contact', priority: 0.5, changeFrequency: 'yearly' },
  ]

  return [
    ...fixed.flatMap((f) => localized(() => f.href, { priority: f.priority, changeFrequency: f.changeFrequency })),
    ...pages.flatMap((p) =>
      localized(() => `/${p.slug}`, {
        lastModified: p.updatedAt,
        priority: ['terms', 'privacy'].includes(p.slug) ? 0.3 : 0.7,
        changeFrequency: 'monthly',
      }),
    ),
    ...categories.flatMap((c) => localized((l) => (c.slugs[l] ? `/blog/category/${c.slugs[l]}` : null), { lastModified: c.updatedAt, priority: 0.5, changeFrequency: 'weekly' })),
    ...posts.flatMap((p) => localized((l) => (p.slugs[l] ? `/blog/${p.slugs[l]}` : null), { lastModified: p.updatedAt, priority: 0.7, changeFrequency: 'monthly' })),
  ]
}
