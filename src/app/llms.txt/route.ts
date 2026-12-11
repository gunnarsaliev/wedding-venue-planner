import { absoluteUrl, SITE_NAME } from '@/lib/seo'
import { getPage, getPosts, listPages } from '@/lib/site/content'
import type { Page } from '@/payload-types'

export const revalidate = 3600

const line = (title: string, url: string, note?: string | null) => `- [${title}](${url})${note ? `: ${note.replace(/\s+/g, ' ').trim()}` : ''}`

/**
 * /llms.txt (llmstxt.org): a plain-markdown map of the site for AI assistants and agents.
 * Built from published content, so it stays in sync with Payload.
 */
export async function GET() {
  const slugs = (await listPages().catch(() => [])).map((p) => p.slug)
  const [pagesEn, postsEn, postsBg] = await Promise.all([
    Promise.all(slugs.map((s) => getPage(s, 'en'))).catch((): (Page | null)[] => []),
    getPosts({ locale: 'en' }).catch(() => ({ docs: [] })),
    getPosts({ locale: 'bg' }).catch(() => ({ docs: [] })),
  ])
  const pages: Page[] = pagesEn.flatMap((p) => (p ? [p] : []))
  const legal = new Set(['terms', 'privacy'])

  const body = [
    `# ${SITE_NAME}`,
    '',
    `> ${SITE_NAME} is a wedding planning web app for couples and wedding agencies. It brings venue comparison, budget, guest list with online RSVPs, checklist, day-of timeline and an AI planning assistant (Eve) into one shared workspace. Available in English and Bulgarian; data hosted in the EU. Free to start.`,
    '',
    'Bulgarian versions of every page live under /bg (e.g. /bg/faq).',
    '',
    '## Product',
    line('Home', absoluteUrl('/', 'en'), 'Overview of features for couples and agencies.'),
    ...pages.filter((p) => !legal.has(p.slug)).map((p) => line(p.title, absoluteUrl(`/${p.slug}`, 'en'), p.meta?.description || p.intro)),
    line('Create a free workspace', absoluteUrl('/register', 'en')),
    '',
    '## Help',
    line('FAQ', absoluteUrl('/faq', 'en'), 'Pricing, AI assistant, guests and RSVPs, accounts and data privacy.'),
    line('Contact', absoluteUrl('/contact', 'en')),
    '',
    '## Blog',
    line('All articles', absoluteUrl('/blog', 'en')),
    ...postsEn.docs.map((p) => line(p.title, absoluteUrl(`/blog/${p.slug}`, 'en'), p.excerpt)),
    ...(postsBg.docs.length ? ['', '## Блог (български)', ...postsBg.docs.map((p) => line(p.title, absoluteUrl(`/blog/${p.slug}`, 'bg'), p.excerpt))] : []),
    '',
    '## Optional',
    ...pages.filter((p) => legal.has(p.slug)).map((p) => line(p.title, absoluteUrl(`/${p.slug}`, 'en'))),
    line('Sitemap', absoluteUrl('/sitemap.xml', 'en').replace(/\/$/, '')),
    '',
  ].join('\n')

  return new Response(body, { headers: { 'Content-Type': 'text/markdown; charset=utf-8' } })
}
