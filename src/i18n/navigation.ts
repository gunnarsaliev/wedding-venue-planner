import { createNavigation } from 'next-intl/navigation'

import type { Locale } from './locales'
import { routing } from './routing'

const nav = createNavigation(routing)

/** Locale-aware Link, usePathname and useRouter: they keep (or switch) the /bg prefix. */
export const { Link, usePathname, useRouter, getPathname } = nav

/** Locale-aware redirect. Explicitly typed so TypeScript knows it never returns. */
export const redirect: typeof nav.redirect = nav.redirect

/** The Payload login screen (outside the localized site), returning to a localized page afterwards. */
export function loginHref(locale: Locale, path: string) {
  return `/admin/login?redirect=${encodeURIComponent(getPathname({ href: path, locale }))}`
}
