import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { PageHeader } from '@/components/site/PageHeader'
import { PostList } from '@/components/site/PostList'
import { isLocale } from '@/i18n/locales'
import { pageMetadata } from '@/lib/seo'
import { getCategories, getCategory, getPosts } from '@/lib/site/content'

type Props = { params: Promise<{ locale: string; slug: string }>; searchParams: Promise<{ page?: string }> }

const pageNumber = (raw?: string) => Math.max(1, Number.parseInt(raw ?? '1', 10) || 1)

async function load(params: Props['params']) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  const category = await getCategory(decodeURIComponent(slug), locale)
  if (!category) notFound()
  return { locale, category }
}

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale, category } = await load(params)
  const page = pageNumber((await searchParams).page)
  const t = await getTranslations({ locale, namespace: 'Site.blog' })
  const href = `/blog/category/${category.slug}`
  return pageMetadata({
    title: page > 1 ? `${category.title} (${page})` : category.title,
    description: category.description || t('categoryMeta', { category: category.title }),
    href: page > 1 ? `${href}?page=${page}` : href,
    locale,
  })
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const { locale, category } = await load(params)
  const page = pageNumber((await searchParams).page)
  const [t, posts, categories] = await Promise.all([getTranslations('Site.blog'), getPosts({ locale, page, categoryId: category.id }), getCategories(locale)])
  if (page > 1 && page > posts.totalPages) notFound()
  const href = `/blog/category/${category.slug}`

  return (
    <div className="mx-auto max-w-6xl px-5 pt-8 sm:px-6 sm:pt-12">
      <PageHeader
        eyebrow={t('categoryEyebrow')}
        title={category.title}
        intro={category.description}
        crumbs={[
          { href: '/blog', label: t('metaTitle') },
          { href, label: category.title },
        ]}
      />
      <PostList posts={posts.docs} categories={categories} activeCategory={category.slug} page={posts.page} totalPages={posts.totalPages} basePath={href} />
    </div>
  )
}
