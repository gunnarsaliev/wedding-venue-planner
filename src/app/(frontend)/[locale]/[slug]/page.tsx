import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { CmsRichText } from '@/components/site/CmsRichText'
import { CtaBanner } from '@/components/site/CtaBanner'
import { JsonLd } from '@/components/site/JsonLd'
import { PageHeader } from '@/components/site/PageHeader'
import { INTL_LOCALE, isLocale, type Locale } from '@/i18n/locales'
import { absoluteUrl, orgId, pageMetadata, websiteId } from '@/lib/seo'
import { getPage } from '@/lib/site/content'

type Props = { params: Promise<{ locale: string; slug: string }> }

async function load({ params }: Props) {
  const { locale, slug } = await params
  if (!isLocale(locale)) notFound()
  const page = await getPage(slug, locale)
  if (!page) notFound()
  return { page, locale }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { page, locale } = await load(props)
  return pageMetadata({
    title: page.meta?.title || page.title,
    description: page.meta?.description || page.intro,
    href: `/${page.slug}`,
    locale,
  })
}

/** Any published page from the Pages collection: about, legal pages and SEO landing pages. */
export default async function CmsPage(props: Props) {
  const { page, locale } = await load(props)
  const t = await getTranslations('Site')
  const updated = new Date(page.updatedAt).toLocaleDateString(INTL_LOCALE[locale as Locale], { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <article className="mx-auto max-w-3xl px-5 pt-8 sm:px-6 sm:pt-12">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'WebPage',
          name: page.title,
          description: page.meta?.description || page.intro || undefined,
          url: absoluteUrl(`/${page.slug}`, locale),
          inLanguage: locale,
          dateModified: page.updatedAt,
          isPartOf: { '@id': websiteId() },
          publisher: { '@id': orgId() },
          about: { '@id': orgId() },
        }}
      />
      <PageHeader title={page.title} intro={page.intro} crumbs={[{ href: `/${page.slug}`, label: page.title }]}>
        {!page.showCta && <p className="mt-5 text-xs text-charcoal/60">{t('lastUpdated', { date: updated })}</p>}
      </PageHeader>
      <CmsRichText data={page.content} locale={locale} className="mt-10" />
      {page.showCta && <CtaBanner />}
    </article>
  )
}
