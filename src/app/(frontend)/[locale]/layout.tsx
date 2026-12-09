import type { Metadata, Viewport } from 'next'
import { notFound } from 'next/navigation'
import NextLink from 'next/link'
import { hasLocale, NextIntlClientProvider } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Raleway } from 'next/font/google'
import { cookies } from 'next/headers'
import React from 'react'

import { LazyEveAssistantDrawer } from '@/components/ai/LazyEveAssistantDrawer'
import { MotionProvider } from '@/components/motion'
import { Celebration } from '@/components/motion/Celebration'
import { LanguageSwitcher } from '@/components/nav/LanguageSwitcher'
import { MobileTabBar } from '@/components/nav/MobileTabBar'
import { Link, loginHref } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'
import { EVE_OPEN_COOKIE, EVE_WIDTH_CLOSED, EVE_WIDTH_OPEN } from '@/lib/eve'
import { getCurrentUser, resolveActiveWedding } from '@/lib/session'

import { logoutAction } from './actions'
import './styles.css'

/** The app's single typeface: Raleway (variable weight, with italics and Cyrillic for Bulgarian). */
const appFont = Raleway({
  subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'],
  style: ['normal', 'italic'],
  variable: '--font-app',
  display: 'swap',
})

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale, namespace: 'Metadata' })
  return {
    title: { default: t('titleDefault'), template: t('titleTemplate') },
    description: t('description'),
  }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover', // lets the tab bar and Eve respect the iPhone home indicator
  themeColor: '#faf8f5',
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  const t = await getTranslations('Layout')
  const user = await getCurrentUser()
  const activeWedding = user ? await resolveActiveWedding(user) : null
  const eveOpen = (await cookies()).get(EVE_OPEN_COOKIE)?.value !== '0'

  return (
    <html
      lang={locale}
      className={appFont.variable}
      // Reserve space for Eve's docked panel before hydration (the drawer keeps it in sync)
      style={user ? ({ '--eve-offset': eveOpen ? EVE_WIDTH_OPEN : EVE_WIDTH_CLOSED } as React.CSSProperties) : undefined}
    >
      <body className="min-h-screen bg-ivory text-charcoal">
        <NextIntlClientProvider>
          <MotionProvider>
            <div className="transition-[padding] duration-300 lg:pr-[var(--eve-offset,0px)]">
              <header className="sticky top-0 z-30 border-b border-linen bg-ivory/85 backdrop-blur-md supports-[backdrop-filter]:bg-ivory/70">
                <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:px-6 sm:py-5">
                  <Link
                    href="/"
                    aria-label={t('homeLabel')}
                    className="font-serif text-xl tracking-wide whitespace-nowrap transition-opacity hover:opacity-80 sm:text-2xl"
                  >
                    Vows <span className="text-gold">&amp;</span> Venues
                  </Link>
                  <nav className="flex items-center gap-4 text-[11px] tracking-[0.2em] uppercase sm:gap-7">
                    {user ? (
                      <>
                        <Link href="/dashboard" className="nav-link hidden hover:text-sage lg:inline">
                          {t('dashboard')}
                        </Link>
                        <Link href="/dashboard/guests" className="nav-link hidden hover:text-sage lg:inline">
                          {t('guests')}
                        </Link>
                        <NextLink href="/admin" className="nav-link hidden hover:text-sage sm:inline">
                          {t('admin')}
                        </NextLink>
                        <form action={logoutAction}>
                          <button type="submit" className="nav-link min-h-11 tracking-[0.2em] uppercase hover:text-sage">
                            {t('signOut')}
                          </button>
                        </form>
                      </>
                    ) : (
                      <>
                        <NextLink href={loginHref(locale, '/dashboard')} className="nav-link hidden hover:text-sage sm:inline">
                          {t('signIn')}
                        </NextLink>
                        <Link href="/register" className="bg-charcoal px-4 py-2 text-ivory transition hover:bg-sage active:scale-[0.97]">
                          {t('getStarted')}
                        </Link>
                      </>
                    )}
                    <LanguageSwitcher className="tracking-[0.15em]" />
                  </nav>
                </div>
              </header>
              <main>{children}</main>
              <footer className={`mt-24 border-t border-linen ${user ? 'mb-20 lg:mb-0' : ''}`}>
                <div className="mx-auto max-w-6xl px-6 py-10 text-center font-serif text-sm text-charcoal/75 italic">{t('footer')}</div>
              </footer>
            </div>
            {user && <MobileTabBar />}
            {user && <Celebration />}
            {user && (
              <LazyEveAssistantDrawer
                userName={user.name}
                weddingId={activeWedding?.id ?? null}
                weddingTitle={activeWedding?.title ?? null}
                currency={activeWedding?.currency ?? 'EUR'}
                initialOpen={eveOpen}
              />
            )}
          </MotionProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
