import type { Metadata, Viewport } from 'next'
import { notFound } from 'next/navigation'
import NextLink from 'next/link'
import { hasLocale, NextIntlClientProvider } from 'next-intl'
import { getTranslations, setRequestLocale } from 'next-intl/server'
import { Inter, Yeseva_One } from 'next/font/google'
import { cookies } from 'next/headers'
import React from 'react'

import { LazyEveAssistantDrawer } from '@/components/ai/LazyEveAssistantDrawer'
import { MotionProvider } from '@/components/motion'
import { Celebration } from '@/components/motion/Celebration'
import { AppShell, type AppShellData } from '@/components/nav/AppShell'
import { LanguageSwitcher } from '@/components/nav/LanguageSwitcher'
import { MobileTabBar } from '@/components/nav/MobileTabBar'
import { SiteFooter } from '@/components/nav/SiteFooter'
import { ServiceWorker } from '@/components/pwa/ServiceWorker'
import { SITE_NAME, siteUrl } from '@/lib/seo'
import { Link, loginHref } from '@/i18n/navigation'
import { routing } from '@/i18n/routing'
import { EVE_OPEN_COOKIE, EVE_WIDTH_CLOSED, EVE_WIDTH_OPEN } from '@/lib/eve'
import { listChats } from '@/lib/chat/service'
import { getCurrentUser, getPayloadClient, getUserWeddings, resolveActiveWedding } from '@/lib/session'
import { RECENT_CHATS, SIDEBAR_COOKIE } from '@/lib/sidebar'
import type { User, Wedding } from '@/payload-types'

import { logoutAction } from './actions'
import './styles.css'

/** Inter for text, Yeseva One for page titles. Both cover Cyrillic for Bulgarian. */
const appFont = Inter({
  subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'],
  style: ['normal', 'italic'],
  variable: '--font-app',
  display: 'swap',
})
const titleFont = Yeseva_One({
  subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'],
  weight: '400',
  variable: '--font-title',
  display: 'swap',
})

/** What the workspace sidebar shows. Recents are a convenience: the page must load without them. */
async function loadShell(user: User, activeWedding: Wedding | null): Promise<AppShellData> {
  const [weddings, recents, cookieStore] = await Promise.all([
    getUserWeddings(user),
    activeWedding
      ? getPayloadClient()
          .then((payload) => listChats(payload, user, { weddingId: activeWedding.id, limit: RECENT_CHATS }))
          .catch((error) => {
            console.error('[layout] could not load recent chats', error)
            return []
          })
      : [],
    cookies(),
  ])
  return {
    user: { name: user.name, email: user.email, role: user.role },
    weddings: weddings.map((w) => ({ id: w.id, title: w.title })),
    activeWeddingId: activeWedding?.id ?? null,
    recents,
    sidebarOpen: cookieStore.get(SIDEBAR_COOKIE)?.value !== '0',
  }
}

type Props = { children: React.ReactNode; params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Omit<Props, 'children'>): Promise<Metadata> {
  const { locale } = await params
  const t = await getTranslations({ locale: hasLocale(routing.locales, locale) ? locale : routing.defaultLocale, namespace: 'Metadata' })
  return {
    metadataBase: new URL(siteUrl()),
    applicationName: SITE_NAME,
    appleWebApp: { capable: true, title: SITE_NAME, statusBarStyle: 'default' },
    title: { default: t('titleDefault'), template: t('titleTemplate') },
    description: t('description'),
    // Let Google and Bing quote as much as they need in snippets and AI answers
    robots: { index: true, follow: true, 'max-snippet': -1, 'max-image-preview': 'large', 'max-video-preview': -1 },
    verification: {
      google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
      other: process.env.BING_SITE_VERIFICATION ? { 'msvalidate.01': process.env.BING_SITE_VERIFICATION } : undefined,
    },
  }
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover', // lets the tab bar and Eve respect the iPhone home indicator
  themeColor: '#ffffff',
}

export default async function LocaleLayout({ children, params }: Props) {
  const { locale } = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  setRequestLocale(locale)

  const t = await getTranslations('Layout')
  const user = await getCurrentUser()
  const activeWedding = user ? await resolveActiveWedding(user) : null
  const eveOpen = (await cookies()).get(EVE_OPEN_COOKIE)?.value === '1'
  const shell = user ? await loadShell(user, activeWedding) : null

  return (
    <html
      lang={locale}
      // Lets Next.js skip smooth scrolling (styles.css) during route transitions
      data-scroll-behavior="smooth"
      className={`${appFont.variable} ${titleFont.variable}`}
      // Reserve space for Eve's docked panel before hydration (the drawer keeps it in sync)
      style={user ? ({ '--eve-offset': eveOpen ? EVE_WIDTH_OPEN : EVE_WIDTH_CLOSED } as React.CSSProperties) : undefined}
    >
      <body className="min-h-screen bg-ivory text-charcoal">
        <ServiceWorker />
        <NextIntlClientProvider>
          <MotionProvider>
            <AppShell
              data={shell}
              header={
                <header className="sticky top-0 z-30 border-b border-linen bg-ivory/85 backdrop-blur-md supports-[backdrop-filter]:bg-ivory/70">
                  <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:px-6 sm:py-5">
                    <Link
                      href="/"
                      aria-label={t('homeLabel')}
                      className="font-serif text-xl tracking-wide whitespace-nowrap transition-opacity hover:opacity-80 sm:text-2xl"
                    >
                      Vows <span className="text-gold">&amp;</span> Venues
                    </Link>
                    <nav className={`flex items-center gap-4 text-[11px] uppercase sm:gap-7 ${user ? 'tracking-[0.2em] lg:gap-4 lg:tracking-[0.12em] 2xl:gap-7 2xl:tracking-[0.2em]' : 'tracking-[0.2em]'}`}>
                      {user ? (
                        <>
                          <Link href="/dashboard" className="nav-link hidden hover:text-sage lg:inline">
                            {t('dashboard')}
                          </Link>
                          <Link href="/dashboard/guests" className="nav-link hidden hover:text-sage lg:inline">
                            {t('guests')}
                          </Link>
                          <Link href="/dashboard/seating" className="nav-link hidden hover:text-sage lg:inline">
                            {t('seating')}
                          </Link>
                          <Link href="/dashboard/gifts" className="nav-link hidden hover:text-sage lg:inline">
                            {t('gifts')}
                          </Link>
                          {user.role !== 'vendor' && (
                            <Link href="/dashboard/team" className="nav-link hidden hover:text-sage lg:inline">
                              {t('team')}
                            </Link>
                          )}
                          <NextLink href="/admin" className="nav-link hidden hover:text-sage sm:inline">
                            {t('admin')}
                          </NextLink>
                          <form action={logoutAction}>
                            <button type="submit" className="nav-link min-h-11 tracking-[inherit] whitespace-nowrap uppercase hover:text-sage">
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
              }
              footer={<SiteFooter signedIn={Boolean(user)} />}
            >
              {children}
            </AppShell>
            {user && <MobileTabBar isVendor={user.role === 'vendor'} />}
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
