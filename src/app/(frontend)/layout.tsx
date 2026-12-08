import type { Metadata, Viewport } from 'next'
import { Raleway } from 'next/font/google'
import { cookies } from 'next/headers'
import Link from 'next/link'
import React from 'react'

import { EveAssistantDrawer } from '@/components/ai/EveAssistantDrawer'
import { MotionProvider } from '@/components/motion'
import { Celebration } from '@/components/motion/Celebration'
import { MobileTabBar } from '@/components/nav/MobileTabBar'
import { EVE_OPEN_COOKIE, EVE_WIDTH_CLOSED, EVE_WIDTH_OPEN } from '@/lib/eve'
import { getCurrentUser, resolveActiveWedding } from '@/lib/session'

import { logoutAction } from './actions'
import './styles.css'

/** The app's single typeface: Raleway (variable weight, with italics and Cyrillic for Bulgarian names). */
const appFont = Raleway({
  subsets: ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'],
  style: ['normal', 'italic'],
  variable: '--font-app',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'Vows & Venues — Wedding Planning for Couples & Agencies',
    template: '%s — Vows & Venues',
  },
  description:
    'Plan every detail of your wedding in one elegant workspace: venues, budget, tasks, guests and the day-of timeline, with an AI planning assistant by your side.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover', // lets the tab bar and Eve respect the iPhone home indicator
  themeColor: '#faf8f5',
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  const activeWedding = user ? await resolveActiveWedding(user) : null
  const eveOpen = (await cookies()).get(EVE_OPEN_COOKIE)?.value !== '0'

  return (
    <html
      lang="en"
      className={appFont.variable}
      // Reserve space for Eve's docked panel before hydration (the drawer keeps it in sync)
      style={user ? ({ '--eve-offset': eveOpen ? EVE_WIDTH_OPEN : EVE_WIDTH_CLOSED } as React.CSSProperties) : undefined}
    >
      <body className="min-h-screen bg-ivory text-charcoal">
        <MotionProvider>
        <div className="transition-[padding] duration-300 lg:pr-[var(--eve-offset,0px)]">
          <header className="sticky top-0 z-30 border-b border-linen bg-ivory/85 backdrop-blur-md supports-[backdrop-filter]:bg-ivory/70">
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] sm:px-6 sm:py-5">
              <Link href="/" className="font-serif text-xl sm:text-2xl tracking-wide whitespace-nowrap transition-opacity hover:opacity-80">
                Vows <span className="text-gold">&amp;</span> Venues
              </Link>
              <nav className="flex items-center gap-5 text-[11px] tracking-[0.2em] uppercase sm:gap-7">
                {user ? (
                  <>
                    <Link href="/dashboard" className="nav-link hidden hover:text-sage lg:inline">
                      Dashboard
                    </Link>
                    <Link href="/dashboard/guests" className="nav-link hidden hover:text-sage lg:inline">
                      Guests
                    </Link>
                    <Link href="/admin" className="hidden nav-link hover:text-sage sm:inline">
                      Admin
                    </Link>
                    <form action={logoutAction}>
                      <button type="submit" className="nav-link min-h-11 tracking-[0.2em] uppercase hover:text-sage">
                        Sign out
                      </button>
                    </form>
                  </>
                ) : (
                  <>
                    <Link href="/admin/login?redirect=%2Fdashboard" className="nav-link hidden hover:text-sage sm:inline">
                      Sign in
                    </Link>
                    <Link
                      href="/register"
                      className="bg-charcoal px-4 py-2 text-ivory transition hover:bg-sage active:scale-[0.97]"
                    >
                      Get started
                    </Link>
                  </>
                )}
              </nav>
            </div>
          </header>
          <main>{children}</main>
          <footer className={`mt-24 border-t border-linen ${user ? 'mb-20 lg:mb-0' : ''}`}>
            <div className="mx-auto max-w-6xl px-6 py-10 text-center font-serif text-sm text-charcoal/75 italic">
              Crafted for celebrations worth remembering.
            </div>
          </footer>
        </div>
        {user && <MobileTabBar />}
        {user && <Celebration />}
        {user && (
          <EveAssistantDrawer
            userName={user.name}
            weddingId={activeWedding?.id ?? null}
            weddingTitle={activeWedding?.title ?? null}
            currency={activeWedding?.currency ?? 'EUR'}
            initialOpen={eveOpen}
          />
        )}
        </MotionProvider>
      </body>
    </html>
  )
}
