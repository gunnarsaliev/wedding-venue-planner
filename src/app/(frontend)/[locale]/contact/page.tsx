import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { JsonLd } from '@/components/site/JsonLd'
import { PageHeader } from '@/components/site/PageHeader'
import { isLocale } from '@/i18n/locales'
import { Link } from '@/i18n/navigation'
import { absoluteUrl, orgId, pageMetadata, websiteId } from '@/lib/seo'

import { ContactForm } from './ContactForm'

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = await getTranslations({ locale, namespace: 'Site.contact' })
  return pageMetadata({ title: t('metaTitle'), description: t('metaDescription'), href: '/contact', locale })
}

export default async function ContactPage({ params }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = await getTranslations('Site.contact')

  return (
    <div className="mx-auto max-w-3xl px-5 pt-8 sm:px-6 sm:pt-12">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'ContactPage',
          name: t('metaTitle'),
          url: absoluteUrl('/contact', locale),
          inLanguage: locale,
          isPartOf: { '@id': websiteId() },
          about: { '@id': orgId() },
        }}
      />
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} intro={t('intro')} crumbs={[{ href: '/contact', label: t('metaTitle') }]}>
        <p className="mt-4 text-sm text-charcoal/70">
          {t.rich('faqHint', {
            link: (chunks) => (
              <Link href="/faq" className="text-sage underline hover:text-gold">
                {chunks}
              </Link>
            ),
          })}
        </p>
      </PageHeader>
      <div className="mt-10">
        <ContactForm />
      </div>
    </div>
  )
}
