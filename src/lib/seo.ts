import type { Metadata } from 'next'

import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/i18n/locales'
import { getPathname } from '@/i18n/navigation'

export const SITE_NAME = 'Vows & Venues'

/** Default social card (src/app/og/route.tsx), used when a page has no image of its own. */
export const DEFAULT_OG_IMAGE = '/og'

/** Absolute origin for canonical URLs, sitemap and social cards. */
export function siteUrl(): string {
  const explicit = process.env.NEXT_PUBLIC_SERVER_URL
  if (explicit) return explicit.replace(/\/$/, '')
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
  return 'http://localhost:3000'
}

/** Absolute URL of `href` in `locale` (English unprefixed, Bulgarian under /bg). */
export const absoluteUrl = (href: string, locale: Locale) => `${siteUrl()}${getPathname({ href, locale })}`

/** Canonical + hreflang alternates for a page that exists in every language at the same path. */
export function alternatesFor(href: string, locale: Locale, perLocale?: Partial<Record<Locale, string>>): Metadata['alternates'] {
  const hrefIn = (l: Locale) => perLocale?.[l] ?? href
  return {
    canonical: absoluteUrl(hrefIn(locale), locale),
    languages: {
      ...Object.fromEntries(LOCALES.map((l) => [l, absoluteUrl(hrefIn(l), l)])),
      'x-default': absoluteUrl(hrefIn(DEFAULT_LOCALE), DEFAULT_LOCALE),
    },
  }
}

const OG_LOCALE: Record<Locale, string> = { en: 'en_GB', bg: 'bg_BG' }

/** Standard page metadata: title, description, canonical/hreflang and Open Graph/Twitter cards. */
export function pageMetadata({
  title,
  description,
  href,
  locale,
  perLocale,
  type = 'website',
  image,
  publishedTime,
  modifiedTime,
  noIndex,
}: {
  title: string
  description?: string | null
  href: string
  locale: Locale
  /** When the slug differs per language (blog posts), the path in each language. */
  perLocale?: Partial<Record<Locale, string>>
  type?: 'website' | 'article'
  image?: { url: string; width?: number | null; height?: number | null; alt?: string | null } | null
  publishedTime?: string | null
  modifiedTime?: string | null
  noIndex?: boolean
}): Metadata {
  const alternates = alternatesFor(href, locale, perLocale)
  const images = image
    ? [{ url: image.url, width: image.width ?? undefined, height: image.height ?? undefined, alt: image.alt ?? title }]
    : [{ url: `${siteUrl()}${DEFAULT_OG_IMAGE}`, width: 1200, height: 630, alt: SITE_NAME }]
  return {
    title,
    description: description ?? undefined,
    alternates,
    openGraph: {
      type,
      siteName: SITE_NAME,
      title,
      description: description ?? undefined,
      url: alternates?.canonical as string,
      locale: OG_LOCALE[locale],
      alternateLocale: LOCALES.filter((l) => l !== locale).map((l) => OG_LOCALE[l]),
      images,
      ...(type === 'article' && { publishedTime: publishedTime ?? undefined, modifiedTime: modifiedTime ?? undefined }),
    },
    twitter: { card: 'summary_large_image', title, description: description ?? undefined, images },
    ...(noIndex && { robots: { index: false, follow: true } }),
  }
}

/** Renders a JSON-LD script; `<` is escaped so content can't break out of the tag. */
export function jsonLd(data: Record<string, unknown> | Record<string, unknown>[]) {
  return { __html: JSON.stringify(data).replace(/</g, '\\u003c') }
}

/** Stable ids so every page's JSON-LD points at the same organisation and website entities. */
export const orgId = () => `${siteUrl()}/#organization`
export const websiteId = () => `${siteUrl()}/#website`

/**
 * Official profiles (Instagram, Facebook, LinkedIn…), comma-separated in SITE_SOCIAL_LINKS.
 * Listed as `sameAs` so search and AI engines connect them to one brand.
 */
export const socialProfiles = (): string[] =>
  (process.env.SITE_SOCIAL_LINKS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^https:\/\//.test(s))

/** Organization entity: who publishes the site, what it does, where to reach it. */
export function organizationJsonLd(locale: Locale, description: string) {
  const sameAs = socialProfiles()
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': orgId(),
    name: SITE_NAME,
    url: siteUrl(),
    logo: { '@type': 'ImageObject', url: `${siteUrl()}/icon.svg` },
    image: `${siteUrl()}${DEFAULT_OG_IMAGE}`,
    description,
    knowsLanguage: ['en', 'bg'],
    areaServed: [{ '@type': 'Country', name: 'Bulgaria' }, { '@type': 'Place', name: 'European Union' }],
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      url: absoluteUrl('/contact', locale),
      availableLanguage: ['English', 'Bulgarian'],
    },
    ...(sameAs.length && { sameAs }),
  }
}
