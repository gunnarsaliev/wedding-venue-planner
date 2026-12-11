import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { notFound, permanentRedirect } from 'next/navigation'

import { CmsRichText } from '@/components/site/CmsRichText'
import { CtaBanner } from '@/components/site/CtaBanner'
import { JsonLd } from '@/components/site/JsonLd'
import { MediaImage } from '@/components/site/MediaImage'
import { PageHeader } from '@/components/site/PageHeader'
import { INTL_LOCALE, isLocale } from '@/i18n/locales'
import { getPathname, Link } from '@/i18n/navigation'
import { absoluteUrl, orgId, pageMetadata, siteUrl, websiteId } from '@/lib/seo'
import { getPost } from '@/lib/site/content'
import type { Category, Media } from '@/payload-types'

type Props = { params: Promise<{ locale: string; slug: string }> }

const decode = (s: string) => {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

async function load({ params }: Props) {
  const { locale, slug: raw } = await params
  if (!isLocale(locale)) notFound()
  const slug = decode(raw)
  const found = await getPost(slug, locale)
  if (!found) notFound()
  // Arrived with the other language's slug (e.g. via the language switcher)
  if ('redirectTo' in found) permanentRedirect(getPathname({ href: `/blog/${found.redirectTo}`, locale }))
  return { locale, ...found }
}

const imageOf = (m: unknown): Media | null => (m && typeof m === 'object' && 'url' in m ? (m as Media) : null)

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, post, slugs } = await load(props)
  const image = imageOf(post.featuredImage)
  return pageMetadata({
    title: post.meta?.title || post.title,
    description: post.meta?.description || post.excerpt,
    href: `/blog/${post.slug}`,
    perLocale: Object.fromEntries(Object.entries(slugs).filter(([, s]) => s).map(([l, s]) => [l, `/blog/${s}`])),
    locale,
    type: 'article',
    image: image?.url ? { url: image.url.startsWith('http') ? image.url : `${siteUrl()}${image.url}`, width: image.width, height: image.height, alt: image.alt } : null,
    publishedTime: post.createdAt,
    modifiedTime: post.updatedAt,
  })
}

export default async function PostPage(props: Props) {
  const { locale, post, authorName } = await load(props)
  const t = await getTranslations('Site.blog')
  const image = imageOf(post.featuredImage)
  const categories = (post.categories ?? []).filter((c): c is Category => typeof c === 'object' && c !== null)
  const date = (iso: string) => new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric' })
  const url = absoluteUrl(`/blog/${post.slug}`, locale)

  return (
    <article className="mx-auto max-w-3xl px-5 pt-8 sm:px-6 sm:pt-12">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BlogPosting',
          headline: post.title,
          description: post.meta?.description || post.excerpt || undefined,
          url,
          mainEntityOfPage: url,
          inLanguage: locale,
          datePublished: post.createdAt,
          dateModified: post.updatedAt,
          ...(image?.url && { image: image.url.startsWith('http') ? image.url : `${siteUrl()}${image.url}` }),
          ...(categories.length && { keywords: categories.map((c) => c.title).join(', ') }),
          author: authorName ? { '@type': 'Person', name: authorName, worksFor: { '@id': orgId() } } : { '@id': orgId() },
          publisher: { '@id': orgId() },
          isPartOf: { '@id': websiteId() },
        }}
      />
      <PageHeader
        title={post.title}
        intro={post.excerpt}
        crumbs={[
          { href: '/blog', label: t('metaTitle') },
          { href: `/blog/${post.slug}`, label: post.title },
        ]}
      >
        <p className="mt-5 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-charcoal/65">
          {authorName && <span>{t('byline', { name: authorName })}</span>}
          <time dateTime={post.createdAt}>{date(post.createdAt)}</time>
          {date(post.updatedAt) !== date(post.createdAt) && (
            <span>
              {t('updated')} <time dateTime={post.updatedAt}>{date(post.updatedAt)}</time>
            </span>
          )}
          {categories.map((c) => (
            <Link key={c.id} href={`/blog/category/${c.slug}`} className="border border-linen bg-white px-2.5 py-1 hover:border-gold/60">
              {c.title}
            </Link>
          ))}
        </p>
      </PageHeader>
      {image && <MediaImage media={image} priority sizes="(min-width: 768px) 768px, 100vw" className="mt-10 w-full border border-linen object-cover" />}
      <CmsRichText data={post.content} locale={locale} className="mt-10" />
      <CtaBanner />
      <p className="mt-10">
        <Link href="/blog" className="text-sm text-sage hover:text-gold">
          {t('back')}
        </Link>
      </p>
    </article>
  )
}
