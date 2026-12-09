import { defineRouting } from 'next-intl/routing'

import { DEFAULT_LOCALE, LOCALES } from './locales'

/**
 * English stays unprefixed (/dashboard, /rsvp/…) so existing links keep
 * working; Bulgarian lives under /bg (/bg/dashboard, /bg/rsvp/…).
 */
export const routing = defineRouting({
  locales: LOCALES,
  defaultLocale: DEFAULT_LOCALE,
  localePrefix: 'as-needed',
})
