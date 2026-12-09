'use client'

import { useLocale, useTranslations } from 'next-intl'

import { Link, usePathname } from '@/i18n/navigation'
import { LOCALE_LABELS, LOCALES } from '@/i18n/locales'

/** EN / БГ toggle; keeps the current page and swaps only the language. */
export function LanguageSwitcher({ className = '' }: { className?: string }) {
  const t = useTranslations('Layout')
  const locale = useLocale()
  const pathname = usePathname()
  return (
    <ul aria-label={t('language')} className={`flex items-center gap-1 ${className}`}>
      {LOCALES.map((code) => {
        const active = code === locale
        return (
          <li key={code}>
            <Link
              href={pathname}
              locale={code}
              lang={code}
              hrefLang={code}
              aria-current={active ? 'true' : undefined}
              aria-label={active ? LOCALE_LABELS[code] : t('switchTo', { language: LOCALE_LABELS[code] })}
              className={`inline-flex min-h-11 min-w-8 items-center justify-center px-1 transition-colors ${active ? 'text-charcoal' : 'text-charcoal/55 hover:text-sage'}`}
            >
              {code === 'bg' ? 'БГ' : 'EN'}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
