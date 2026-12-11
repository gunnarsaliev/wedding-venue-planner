import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { Link, loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { isSeatable, seatsNeeded } from '@/lib/seating/arrange'
import { loadSeating } from '@/lib/seating/service'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'

import { PrintButton } from './PrintButton'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Seating.printPage')
  return { title: t('metaTitle'), robots: { index: false } }
}

/** Printable seating chart: guests per table, then an A–Z list for place cards and the venue's door list. */
export default async function SeatingPrintPage() {
  const [locale, t] = await Promise.all([getLocale() as Promise<Locale>, getTranslations('Seating.printPage')])
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/dashboard/seating/print'))
  const wedding = await resolveActiveWedding(user)
  if (!wedding || user.role === 'vendor') return localeRedirect({ href: '/dashboard', locale })

  const payload = await getPayloadClient()
  const { tables, guests } = await loadSeating(payload, wedding.id, { user, overrideAccess: false })
  const seatable = guests.filter(isSeatable)
  const collator = new Intl.Collator(INTL_LOCALE[locale])
  const byName = [...seatable].sort((a, b) => collator.compare(a.name, b.name))
  const tableName = new Map(tables.map((x) => [x.id, x.name]))
  const sortedTables = [...tables].sort((a, b) => collator.compare(a.name, b.name) || a.id - b.id)
  const date = wedding.weddingDate ? new Date(wedding.weddingDate).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric' }) : null

  return (
    <div className="print-area mx-auto max-w-5xl px-4 pt-6 pb-16 sm:px-6 sm:pt-10 print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link href="/dashboard/seating" className="text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold">
          {t('back')}
        </Link>
        <PrintButton label={t('printButton')} />
      </div>

      <header className="mt-6 border-b border-linen pb-4 text-center print:mt-0">
        <h1 className="font-serif text-4xl">{wedding.title}</h1>
        <p className="mt-1 text-sm tracking-[0.2em] text-charcoal/70 uppercase">
          {t('title')}
          {date && ` · ${date}`}
        </p>
      </header>

      <section className="mt-8">
        <h2 className="text-[11px] font-medium tracking-[0.2em] text-sage uppercase">{t('byTable')}</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3">
          {sortedTables.map((table) => {
            const at = seatable.filter((g) => g.tableId === table.id).sort((a, b) => collator.compare(a.name, b.name))
            const used = at.reduce((n, g) => n + seatsNeeded(g), 0)
            return (
              <article key={table.id} className="break-inside-avoid border border-linen p-4">
                <h3 className="flex items-baseline justify-between gap-2 border-b border-linen pb-2 font-serif text-xl">
                  {table.name}
                  <span className="text-xs text-charcoal/60 tabular-nums">{t('count', { used, seats: table.seats })}</span>
                </h3>
                <ol className="mt-2 space-y-1 text-sm">
                  {at.map((g) => (
                    <li key={g.id}>
                      {g.name}
                      {g.dietary && <span className="text-xs text-charcoal/60"> — {g.dietary}</span>}
                    </li>
                  ))}
                </ol>
              </article>
            )
          })}
        </div>
      </section>

      <section className="mt-10 break-before-page">
        <h2 className="text-[11px] font-medium tracking-[0.2em] text-sage uppercase">{t('alphabetical')}</h2>
        <table className="mt-4 w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-charcoal/30 text-left text-xs tracking-[0.12em] uppercase">
              <th className="py-2 pr-4 font-medium">{t('guest')}</th>
              <th className="py-2 pr-4 font-medium">{t('table')}</th>
              <th className="py-2 font-medium">{t('dietary')}</th>
            </tr>
          </thead>
          <tbody>
            {byName.map((g) => (
              <tr key={g.id} className="break-inside-avoid border-b border-linen">
                <td className="py-1.5 pr-4">{g.name}</td>
                <td className="py-1.5 pr-4">{g.tableId ? tableName.get(g.tableId) : <span className="text-charcoal/50 italic">{t('notSeated')}</span>}</td>
                <td className="py-1.5 text-charcoal/70">{g.dietary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  )
}
