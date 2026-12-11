import { getLocale, getTranslations } from 'next-intl/server'

import { Stagger, StaggerItem } from '@/components/motion'
import { Icon } from '@/components/ui/Icon'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { Link } from '@/i18n/navigation'
import type { PostCard } from '@/lib/site/content'

import { MediaImage } from './MediaImage'

/** Grid of post cards plus category filter and pagination. */
export async function PostList({
  posts,
  categories,
  activeCategory,
  page,
  totalPages,
  basePath,
}: {
  posts: PostCard[]
  categories: { id: number; title: string; slug: string }[]
  activeCategory: string | null
  page: number
  totalPages: number
  /** "/blog" or "/blog/category/<slug>" — pagination adds ?page=N */
  basePath: string
}) {
  const [t, locale] = await Promise.all([getTranslations('Site.blog'), getLocale() as Promise<Locale>])
  const date = (iso: string) => new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric' })
  const pageHref = (n: number) => (n <= 1 ? basePath : `${basePath}?page=${n}`)
  const chip = (active: boolean) =>
    `inline-flex min-h-9 items-center border px-3.5 text-sm transition-colors ${active ? 'border-charcoal bg-charcoal text-ivory' : 'border-linen bg-white hover:border-gold/60'}`

  return (
    <>
      {categories.length > 0 && (
        <nav aria-label={t('categories')} className="mt-8 flex flex-wrap gap-2">
          <Link href="/blog" className={chip(activeCategory === null)} aria-current={activeCategory === null ? 'page' : undefined}>
            {t('all')}
          </Link>
          {categories.map((c) => (
            <Link key={c.id} href={`/blog/category/${c.slug}`} className={chip(activeCategory === c.slug)} aria-current={activeCategory === c.slug ? 'page' : undefined}>
              {c.title}
            </Link>
          ))}
        </nav>
      )}

      {posts.length === 0 ? (
        <p className="mt-16 text-center text-charcoal/70">{t('empty')}</p>
      ) : (
        <Stagger className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {posts.map((p, i) => (
            <StaggerItem key={p.id}>
              <article className="group flex h-full flex-col border border-linen bg-paper transition-shadow hover:shadow-[0_14px_40px_-24px_rgba(44,42,41,0.45)]">
                {p.featuredImage && (
                  <Link href={`/blog/${p.slug}`} tabIndex={-1} aria-hidden="true" className="block aspect-[3/2] overflow-hidden bg-linen">
                    <MediaImage media={p.featuredImage} priority={i < 3} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
                  </Link>
                )}
                <div className="flex flex-1 flex-col p-5">
                  <p className="text-xs text-charcoal/60">
                    <time dateTime={p.createdAt}>{date(p.createdAt)}</time>
                    {p.categories[0] && <> · {p.categories[0].title}</>}
                  </p>
                  <h2 className="mt-2 font-serif text-2xl leading-snug font-medium">
                    <Link href={`/blog/${p.slug}`} className="hover:text-sage">
                      {p.title}
                    </Link>
                  </h2>
                  {p.excerpt && <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-charcoal/75">{p.excerpt}</p>}
                  <Link href={`/blog/${p.slug}`} className="mt-auto inline-flex items-center gap-1.5 pt-4 text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold" aria-label={`${t('readMore')}: ${p.title}`}>
                    {t('readMore')}
                    <Icon name="arrowRight" className="transition-transform group-hover:translate-x-1" />
                  </Link>
                </div>
              </article>
            </StaggerItem>
          ))}
        </Stagger>
      )}

      {totalPages > 1 && (
        <nav aria-label={t('pagination')} className="mt-12 flex items-center justify-between border-t border-linen pt-6 text-sm">
          {page > 1 ? (
            <Link href={pageHref(page - 1)} rel="prev" className="text-sage hover:text-gold">
              ← {t('newer')}
            </Link>
          ) : (
            <span />
          )}
          <span className="text-charcoal/65">{t('pageOf', { page, total: totalPages })}</span>
          {page < totalPages ? (
            <Link href={pageHref(page + 1)} rel="next" className="text-sage hover:text-gold">
              {t('older')} →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      )}
    </>
  )
}
