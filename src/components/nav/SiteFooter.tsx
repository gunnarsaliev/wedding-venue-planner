'use client'

import { motion, type Variants } from 'motion/react'
import NextLink from 'next/link'
import { useLocale, useTranslations } from 'next-intl'

import { Icon, type IconName } from '@/components/ui/Icon'
import type { Locale } from '@/i18n/locales'
import { Link, loginHref, usePathname } from '@/i18n/navigation'

import { LanguageSwitcher } from './LanguageSwitcher'

/** Signed-in workspace screens keep a slim footer; everything else is a public page. */
const APP_ROUTES = ['/dashboard', '/onboarding']

type FooterLink = { href: string; label: string; icon: IconName; external?: boolean }

const columnVariants: Variants = {
  hidden: { opacity: 0, y: 16 },
  show: (i: number) => ({ opacity: 1, y: 0, transition: { duration: 0.5, delay: 0.06 * i, ease: [0.22, 1, 0.36, 1] } }),
}

/** Site-wide footer: full on public pages, a single line inside the app. */
export function SiteFooter({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations('Footer')
  const locale = useLocale() as Locale
  const pathname = usePathname() // without the /bg prefix
  const year = new Date().getFullYear()
  const inApp = APP_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`))
  // Leave room for the phone tab bar when signed in
  const tabBarSpace = signedIn ? 'mb-20 lg:mb-0' : ''

  if (inApp) {
    return (
      <footer className={`mt-24 border-t border-linen ${tabBarSpace}`}>
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-2 px-6 py-8 text-center sm:flex-row sm:justify-between sm:text-left">
          <p className="font-serif text-sm text-charcoal/75 italic">{t('tagline')}</p>
          <nav aria-label={t('legal')} className="flex gap-5 text-xs text-charcoal/70">
            <Link href="/terms" className="hover:text-sage">
              {t('terms')}
            </Link>
            <Link href="/privacy" className="hover:text-sage">
              {t('privacy')}
            </Link>
          </nav>
        </div>
      </footer>
    )
  }

  const columns: { title: string; links: FooterLink[] }[] = [
    {
      title: t('plan'),
      links: [
        { href: '/', label: t('home'), icon: 'house' },
        signedIn
          ? { href: '/dashboard', label: t('dashboard'), icon: 'squaresFour' }
          : { href: '/register', label: t('getStarted'), icon: 'rocket' },
        ...(signedIn ? [] : [{ href: loginHref(locale, '/dashboard'), label: t('signIn'), icon: 'signIn' as const, external: true }]),
      ],
    },
    {
      title: t('company'),
      links: [
        { href: '/about', label: t('aboutUs'), icon: 'info' },
        { href: '/blog', label: t('blog'), icon: 'newspaper' },
        { href: '/contact', label: t('contact'), icon: 'chat' },
      ],
    },
    {
      title: t('help'),
      links: [
        { href: '/faq', label: t('faq'), icon: 'question' },
        { href: '/contact', label: t('contact'), icon: 'envelope' },
      ],
    },
    {
      title: t('legal'),
      links: [
        { href: '/terms', label: t('terms'), icon: 'fileText' },
        { href: '/privacy', label: t('privacy'), icon: 'shieldCheck' },
      ],
    },
  ]

  return (
    <footer className={`relative mt-24 overflow-hidden border-t border-linen bg-paper ${tabBarSpace}`}>
      {/* Soft gold glow along the top edge */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />

      <div className="mx-auto max-w-6xl px-6 pt-14 pb-8">
        <div className="grid gap-10 lg:grid-cols-[1.3fr_2fr]">
          <motion.div variants={columnVariants} custom={0} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-40px' }}>
            <Link href="/" className="font-serif text-2xl tracking-wide transition-opacity hover:opacity-80">
              Vows <span className="text-gold">&amp;</span> Venues
            </Link>
            <p className="mt-2 font-serif text-base text-charcoal/80 italic">{t('tagline')}</p>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-charcoal/70">{t('about')}</p>
            <div className="mt-5 flex items-center gap-2 text-[11px] tracking-[0.15em] text-charcoal/70 uppercase">
              <Icon name="globe" className="text-base text-sage" />
              <span className="sr-only">{t('language')}</span>
              <LanguageSwitcher />
            </div>
          </motion.div>

          <nav aria-label={t('footerNav')} className="grid grid-cols-2 gap-8 sm:grid-cols-4">
            {columns.map((col, i) => (
              <motion.div key={col.title} variants={columnVariants} custom={i + 1} initial="hidden" whileInView="show" viewport={{ once: true, margin: '-40px' }}>
                <h2 className="text-[11px] font-medium tracking-[0.2em] text-sage uppercase">{col.title}</h2>
                <ul className="mt-4 space-y-2.5">
                  {col.links.map((link) => {
                    const content = (
                      <>
                        <Icon name={link.icon} className="text-base text-charcoal/40 transition-colors group-hover:text-gold" />
                        <span className="transition-transform duration-200 group-hover:translate-x-0.5">{link.label}</span>
                      </>
                    )
                    const cls = 'group inline-flex min-h-8 items-center gap-2 text-sm text-charcoal/80 transition-colors hover:text-charcoal'
                    return (
                      <li key={`${col.title}-${link.href}`}>
                        {link.external ? (
                          <NextLink href={link.href} className={cls}>
                            {content}
                          </NextLink>
                        ) : (
                          <Link href={link.href} className={cls}>
                            {content}
                          </Link>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </motion.div>
            ))}
          </nav>
        </div>

        <div className="mt-12 flex flex-col-reverse items-center gap-4 border-t border-linen pt-6 sm:flex-row sm:justify-between">
          <p className="text-xs text-charcoal/60">{t('rights', { year })}</p>
          <motion.button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.95 }}
            className="group inline-flex min-h-10 items-center gap-2 text-[11px] tracking-[0.15em] text-charcoal/70 uppercase hover:text-sage"
          >
            {t('backToTop')}
            <span className="flex size-8 items-center justify-center rounded-full border border-linen bg-white transition-colors group-hover:border-gold/60">
              <Icon name="arrowUp" className="transition-transform duration-200 group-hover:-translate-y-0.5" />
            </span>
          </motion.button>
        </div>
      </div>
    </footer>
  )
}
