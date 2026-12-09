/** Single source of truth for languages, shared by Payload and the Next.js site. */
export const LOCALES = ['en', 'bg'] as const
export type Locale = (typeof LOCALES)[number]
export const DEFAULT_LOCALE: Locale = 'en'

export const LOCALE_LABELS: Record<Locale, string> = { en: 'English', bg: 'Български' }

/** BCP 47 tags for Intl date/number formatting */
export const INTL_LOCALE: Record<Locale, string> = { en: 'en-GB', bg: 'bg-BG' }

export const isLocale = (value: unknown): value is Locale => LOCALES.includes(value as Locale)
