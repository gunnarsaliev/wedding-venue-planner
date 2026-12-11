import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { PageHeader } from '@/components/site/PageHeader'
import { PostList } from '@/components/site/PostList'
import { isLocale } from '@/i18n/locales'
import { pageMetadata } from '@/lib/seo'
import { getCategories, getPosts } from '@/lib/site/content'

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string }> }

const pageNumber = (raw?: string) => Math.max(1, Number.parseInt(raw ?? '1', 10) || 1)

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const page = pageNumber((await searchParams).page)
  const t = await getTranslations({ locale, namespace: 'Site.blog' })
  return pageMetadata({
    title: page > 1 ? `${t('metaTitle')} (${page})` : t('metaTitle'),
    description: t('metaDescription'),
    href: page > 1 ? `/blog?page=${page}` : '/blog',
    locale,
  })
}

export default async function BlogPage({ params, searchParams }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const page = pageNumber((await searchParams).page)
  const [t, posts, categories] = await Promise.all([getTranslations('Site.blog'), getPosts({ locale, page }), getCategories(locale)])
  if (page > 1 && page > posts.totalPages) notFound()

  return (
    <div className="mx-auto max-w-6xl px-5 pt-8 sm:px-6 sm:pt-12">
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} intro={t('intro')} crumbs={[{ href: '/blog', label: t('metaTitle') }]} />
      <PostList posts={posts.docs} categories={categories} activeCategory={null} page={posts.page} totalPages={posts.totalPages} basePath="/blog" />
    </div>
  )
}
