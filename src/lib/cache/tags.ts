/**
 * Next.js data-cache tags for Payload reads cached across requests.
 * Collection hooks in `./hooks.ts` revalidate them when documents change.
 */
export const cacheTags = {
  /** Every wedding document: membership lists, titles, onboarding state */
  weddings: 'weddings',
  /** One wedding's public page data (RSVP + venue questionnaire), by slug */
  publicWedding: (slug: string) => `public-wedding:${slug}`,
  /** One wedding's public guest program */
  publicTimeline: (weddingId: number | string) => `public-timeline:${weddingId}`,
  /** Blog posts and categories */
  blog: 'blog',
  /** CMS pages (about, terms, privacy…) */
  pages: 'pages',
  /** FAQ entries */
  faqs: 'faqs',
} as const
