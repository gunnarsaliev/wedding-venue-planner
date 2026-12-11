import { getLocale, getTranslations } from 'next-intl/server'

import { Reveal } from '@/components/motion'
import { eyebrowCls } from '@/components/ui/styles'
import type { Locale } from '@/i18n/locales'
import { Link } from '@/i18n/navigation'
import { absoluteUrl } from '@/lib/seo'

import { JsonLd } from './JsonLd'

export type Crumb = { href: string; label: string }

/** Breadcrumb trail + page title block, with BreadcrumbList structured data. */
export async function PageHeader({
  eyebrow,
  title,
  intro,
  crumbs,
  children,
}: {
  eyebrow?: string
  title: string
  intro?: string | null
  /** Trail after "Home"; the last item is the current page. */
  crumbs: Crumb[]
  children?: React.ReactNode
}) {
  const [t, locale] = await Promise.all([getTranslations('Site'), getLocale() as Promise<Locale>])
  const trail: Crumb[] = [{ href: '/', label: t('home') }, ...crumbs]
  return (
    <header className="border-b border-linen pb-10">
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: trail.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.label, item: absoluteUrl(c.href, locale) })),
        }}
      />
      <nav aria-label={t('breadcrumb')} className="text-xs text-charcoal/65">
        <ol className="flex flex-wrap items-center gap-1.5">
          {trail.map((c, i) => (
            <li key={c.href} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden="true">/</span>}
              {i < trail.length - 1 ? (
                <Link href={c.href} className="hover:text-sage">
                  {c.label}
                </Link>
              ) : (
                <span aria-current="page" className="text-charcoal/80">
                  {c.label}
                </span>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <Reveal immediate>
        {eyebrow && <p className={`${eyebrowCls} mt-8`}>{eyebrow}</p>}
        <h1 className={`${eyebrow ? 'mt-3' : 'mt-8'} font-serif text-4xl leading-tight font-medium text-balance sm:text-5xl`}>{title}</h1>
        {intro && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-charcoal/75">{intro}</p>}
        {children}
      </Reveal>
    </header>
  )
}
