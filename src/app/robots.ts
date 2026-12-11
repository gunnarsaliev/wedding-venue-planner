import type { MetadataRoute } from 'next'

import { siteUrl } from '@/lib/seo'

/** Private app areas: never crawled, by any bot. */
const PRIVATE = ['/dashboard', '/onboarding', '/rsvp/', '/submit-venue/', '/join/']
const DISALLOW = ['/admin', '/api/', ...PRIVATE, ...PRIVATE.map((p) => `/bg${p}`)]

/**
 * AI assistants' crawlers, named explicitly so the intent is unambiguous.
 * - Search / answer bots: being in their index is what gets the site cited in AI answers.
 * - Training bots: let models learn the brand and content. Move any of them to
 *   BLOCKED_TRAINING_BOTS to opt out of model training without leaving AI search.
 */
const AI_SEARCH_BOTS = ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Perplexity-User', 'DuckAssistBot', 'MistralAI-User']
const AI_TRAINING_BOTS = ['GPTBot', 'ClaudeBot', 'Google-Extended', 'Applebot-Extended', 'CCBot', 'meta-externalagent']
const BLOCKED_TRAINING_BOTS: string[] = []

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: DISALLOW },
      { userAgent: [...AI_SEARCH_BOTS, ...AI_TRAINING_BOTS.filter((b) => !BLOCKED_TRAINING_BOTS.includes(b))], allow: '/', disallow: DISALLOW },
      ...(BLOCKED_TRAINING_BOTS.length ? [{ userAgent: BLOCKED_TRAINING_BOTS, disallow: '/' }] : []),
    ],
    sitemap: `${siteUrl()}/sitemap.xml`,
    host: siteUrl(),
  }
}
