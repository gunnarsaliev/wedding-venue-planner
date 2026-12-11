import { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'
import { convertMarkdownToLexical, editorConfigFactory } from '@payloadcms/richtext-lexical'

import { STARTER_FAQS, STARTER_PAGES } from '../lib/site/starterContent'

/**
 * Data migration: EN/BG starter pages (about, legal, SEO landing pages) and FAQs.
 * Idempotent — a page whose slug already exists is left untouched, and FAQs are
 * only added when the collection is empty.
 */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  const editorConfig = await editorConfigFactory.default({ config: payload.config })
  // Bulgarian copy links to /privacy etc.: keep readers in Bulgarian
  const toLexical = (markdown: string, locale: 'en' | 'bg') =>
    convertMarkdownToLexical({ editorConfig, markdown: locale === 'bg' ? markdown.replace(/\]\(\//g, '](/bg/') : markdown })

  for (const page of STARTER_PAGES) {
    const exists = await payload.count({ collection: 'pages', where: { slug: { equals: page.slug } }, req })
    if (exists.totalDocs) {
      payload.logger.info(`[seed_site_content] page "${page.slug}" exists, skipping`)
      continue
    }
    const created = await payload.create({
      collection: 'pages',
      locale: 'en',
      req,
      data: {
        slug: page.slug,
        generateSlug: false,
        showCta: page.showCta,
        title: page.title.en,
        intro: page.intro.en,
        content: toLexical(page.content.en, 'en'),
        meta: { title: page.metaTitle.en, description: page.metaDescription.en },
        _status: 'published',
      },
    })
    await payload.update({
      collection: 'pages',
      id: created.id,
      locale: 'bg',
      req,
      data: {
        title: page.title.bg,
        intro: page.intro.bg,
        content: toLexical(page.content.bg, 'bg'),
        meta: { title: page.metaTitle.bg, description: page.metaDescription.bg },
        _status: 'published',
      },
    })
  }

  const faqCount = await payload.count({ collection: 'faqs', req })
  if (faqCount.totalDocs) {
    payload.logger.info('[seed_site_content] FAQs exist, skipping')
    return
  }
  for (const [i, faq] of STARTER_FAQS.entries()) {
    const created = await payload.create({
      collection: 'faqs',
      locale: 'en',
      req,
      data: { topic: faq.topic, order: (i + 1) * 10, question: faq.question.en, answer: toLexical(faq.answer.en, 'en') },
    })
    await payload.update({
      collection: 'faqs',
      id: created.id,
      locale: 'bg',
      req,
      data: { question: faq.question.bg, answer: toLexical(faq.answer.bg, 'bg') },
    })
  }
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  await payload.delete({ collection: 'pages', where: { slug: { in: STARTER_PAGES.map((p) => p.slug) } }, req })
  await payload.delete({ collection: 'faqs', where: { question: { in: STARTER_FAQS.map((f) => f.question.en) } }, locale: 'en', req })
}
