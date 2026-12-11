import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { convertLexicalToPlaintext } from '@payloadcms/richtext-lexical/plaintext'
import type { Metadata } from 'next'
import { getTranslations } from 'next-intl/server'
import { notFound } from 'next/navigation'

import { CmsRichText } from '@/components/site/CmsRichText'
import { FaqAccordion } from '@/components/site/FaqAccordion'
import { JsonLd } from '@/components/site/JsonLd'
import { PageHeader } from '@/components/site/PageHeader'
import { Icon } from '@/components/ui/Icon'
import { btnPrimary } from '@/components/ui/styles'
import { isLocale } from '@/i18n/locales'
import { Link } from '@/i18n/navigation'
import { pageMetadata } from '@/lib/seo'
import { getFaqs } from '@/lib/site/content'
import type { Faq } from '@/payload-types'

type Props = { params: Promise<{ locale: string }> }

const TOPICS: Faq['topic'][] = ['general', 'planning', 'guests', 'account']

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = await getTranslations({ locale, namespace: 'Site.faq' })
  return pageMetadata({ title: t('metaTitle'), description: t('metaDescription'), href: '/faq', locale })
}

export default async function FaqPage({ params }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const [t, faqs] = await Promise.all([getTranslations('Site.faq'), getFaqs(locale)])
  const groups = TOPICS.map((topic) => ({ topic, items: faqs.filter((f) => f.topic === topic) })).filter((g) => g.items.length)

  return (
    <div className="mx-auto max-w-3xl px-5 pt-8 sm:px-6 sm:pt-12">
      {faqs.length > 0 && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            inLanguage: locale,
            mainEntity: faqs.map((f) => ({
              '@type': 'Question',
              name: f.question,
              acceptedAnswer: { '@type': 'Answer', text: convertLexicalToPlaintext({ data: f.answer as SerializedEditorState }).trim() },
            })),
          }}
        />
      )}
      <PageHeader eyebrow={t('eyebrow')} title={t('title')} intro={t('intro')} crumbs={[{ href: '/faq', label: t('metaTitle') }]} />

      {groups.length === 0 ? (
        <p className="mt-16 text-center text-charcoal/70">{t('empty')}</p>
      ) : (
        groups.map((g) => (
          <section key={g.topic} className="mt-12" aria-labelledby={`faq-${g.topic}`}>
            <h2 id={`faq-${g.topic}`} className="mb-2 text-[11px] font-medium tracking-[0.2em] text-sage uppercase">
              {t(`topics.${g.topic}`)}
            </h2>
            <FaqAccordion
              items={g.items.map((f) => ({ id: f.id, question: f.question, answer: <CmsRichText data={f.answer as SerializedEditorState} locale={locale} className="text-base" /> }))}
            />
          </section>
        ))
      )}

      <aside className="mt-16 flex flex-col items-start gap-4 border border-linen bg-paper p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div>
          <h2 className="font-serif text-2xl">{t('stillTitle')}</h2>
          <p className="mt-1 text-sm text-charcoal/75">{t('stillBody')}</p>
        </div>
        <Link href="/contact" className={`${btnPrimary} inline-flex shrink-0 items-center gap-2`}>
          <Icon name="chat" />
          {t('contact')}
        </Link>
      </aside>
    </div>
  )
}
