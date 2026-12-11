import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'

import { AmbientGlow, Float, Reveal, Stagger, StaggerItem } from '@/components/motion'
import { Rings } from '@/components/ui/Rings'
import { btnPrimary, btnSecondary, cardCls, eyebrowCls } from '@/components/ui/styles'
import { Link, loginHref } from '@/i18n/navigation'
import { isLocale } from '@/i18n/locales'
import { absoluteUrl, organizationJsonLd, orgId, pageMetadata, SITE_NAME, websiteId } from '@/lib/seo'
import { getCurrentUser } from '@/lib/session'
import { JsonLd } from '@/components/site/JsonLd'

const FEATURES = ['venues', 'budget', 'checklist', 'guests'] as const

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const t = await getTranslations({ locale, namespace: 'Metadata' })
  return { ...pageMetadata({ title: t('titleDefault'), description: t('description'), href: '/', locale }), title: { absolute: t('titleDefault') } }
}

export default async function HomePage() {
  const [user, t, locale] = await Promise.all([
    getCurrentUser(),
    getTranslations('Home'),
    getLocale(),
  ])

  const home = absoluteUrl('/', locale as 'en' | 'bg')
  return (
    <>
      <JsonLd
        data={[
          organizationJsonLd(locale as 'en' | 'bg', t('intro')),
          { '@context': 'https://schema.org', '@type': 'WebSite', '@id': websiteId(), name: SITE_NAME, url: home, inLanguage: ['en', 'bg'], publisher: { '@id': orgId() } },
          {
            '@context': 'https://schema.org',
            '@type': 'SoftwareApplication',
            name: SITE_NAME,
            applicationCategory: 'LifestyleApplication',
            operatingSystem: 'Web',
            url: home,
            publisher: { '@id': orgId() },
            offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
          },
        ]}
      />
      <section className="relative overflow-hidden">
        <AmbientGlow />
        <Stagger
          immediate
          interval={0.12}
          className="relative mx-auto max-w-4xl px-6 pt-24 pb-20 text-center"
        >
          <StaggerItem>
            <Float className="mx-auto w-fit">
              <Rings className="text-gold" size={64} />
            </Float>
          </StaggerItem>
          <StaggerItem as="p" className={`mt-6 ${eyebrowCls}`}>
            {t('eyebrow')}
          </StaggerItem>
          <StaggerItem>
            <h1 className="mt-6 font-serif text-5xl leading-[1.05] font-medium text-balance sm:text-7xl">
              {t('headline')}
              <span className="block text-gold italic">{t('headlineAccent')}</span>
            </h1>
          </StaggerItem>
          <StaggerItem className="mx-auto my-8 h-px w-16 bg-gold">{null}</StaggerItem>
          <StaggerItem
            as="p"
            className="mx-auto max-w-2xl font-serif text-xl leading-relaxed text-charcoal/80"
          >
            {t('intro')}
          </StaggerItem>
          <StaggerItem className="mt-12 flex flex-col items-center justify-center gap-4 sm:flex-row">
            {user ? (
              <Link href="/dashboard" className={`${btnPrimary} min-w-64`}>
                {t('openDashboard')}
              </Link>
            ) : (
              <>
                <Link href="/register" className={`${btnPrimary} min-w-64`}>
                  {t('startFree')}
                </Link>
                <a href={loginHref(locale, '/dashboard')} className={`${btnSecondary} min-w-64`}>
                  {t('signIn')}
                </a>
              </>
            )}
          </StaggerItem>
        </Stagger>
      </section>

      <Stagger as="section" className="mx-auto grid max-w-6xl gap-6 px-6 md:grid-cols-2">
        {[
          { key: 'couples', href: '/register?type=couple' },
          { key: 'agencies', href: '/register?type=agency' },
        ].map(({ key, href }) => {
          const k = key as 'couples' | 'agencies'
          return (
            <StaggerItem as="article" key={k} className={`card-lift flex flex-col p-10 ${cardCls}`}>
              <p className={eyebrowCls}>{t(`${k}.eyebrow`)}</p>
              <h2 className="mt-3 font-serif text-3xl font-medium">{t(`${k}.title`)}</h2>
              <p className="mt-4 flex-1 leading-relaxed text-charcoal/70">{t(`${k}.body`)}</p>
              {!user && (
                <Link
                  href={href}
                  className="group mt-8 self-start text-xs font-medium tracking-[0.2em] text-sage uppercase hover:text-gold"
                >
                  {t(`${k}.cta`)}{' '}
                  <span className="inline-block transition-transform group-hover:translate-x-1">
                    →
                  </span>
                </Link>
              )}
            </StaggerItem>
          )
        })}
      </Stagger>

      <section className="mx-auto mt-24 max-w-6xl px-6">
        <Reveal className="text-center">
          <p className={eyebrowCls}>{t('insideEyebrow')}</p>
          <h2 className="mt-3 font-serif text-4xl font-medium">{t('insideTitle')}</h2>
        </Reveal>
        <Stagger
          as="ul"
          className="mt-12 grid gap-px overflow-hidden border border-linen bg-linen sm:grid-cols-2"
        >
          {FEATURES.map((f, i) => (
            <StaggerItem
              as="li"
              key={f}
              className="bg-paper p-8 transition-colors duration-300 hover:bg-white"
            >
              <span className="font-serif text-lg text-gold italic">0{i + 1}</span>
              <h3 className="mt-2 font-serif text-2xl font-medium">{t(`features.${f}.title`)}</h3>
              <p className="mt-3 text-sm leading-relaxed text-charcoal/70">
                {t(`features.${f}.body`)}
              </p>
            </StaggerItem>
          ))}
        </Stagger>
      </section>

      <Reveal as="section" className="mx-auto mt-24 max-w-3xl px-6 text-center">
        <p className={eyebrowCls}>{t('eveEyebrow')}</p>
        <h2 className="mt-3 font-serif text-4xl font-medium">{t('eveTitle')}</h2>
        <p className="mx-auto mt-5 max-w-xl font-serif text-xl leading-relaxed text-charcoal/75 italic">
          {t('eveQuote')}
        </p>
        <p className="mt-5 text-sm text-charcoal/75">{t('eveBody')}</p>
      </Reveal>
    </>
  )
}
