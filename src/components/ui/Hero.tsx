import { getTranslations } from 'next-intl/server'

import { Icon } from '@/components/ui/Icon'

type Person = { name: string; city?: string | null }

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase() || '?'

/**
 * The page frame of the workspace: a deep wine header with the page title, and a
 * white sheet with the content rising over it.
 */
export async function PageShell({
  person,
  title,
  subtitle,
  actions,
  wide = false,
  children,
}: {
  person: Person
  title: string
  subtitle?: React.ReactNode
  actions?: React.ReactNode
  wide?: boolean
  children: React.ReactNode
}) {
  const t = await getTranslations('Hero')
  const width = wide ? 'max-w-[96rem]' : 'max-w-6xl'
  return (
    <>
      <header className="relative overflow-hidden bg-wine text-white">
        {/* Warm light and arches, drawn in CSS */}
        <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(60%_90%_at_75%_100%,rgb(242_150_72/0.45),transparent),radial-gradient(45%_70%_at_20%_0%,rgb(214_63_174/0.28),transparent)]" />
        <div aria-hidden="true" className="absolute -right-10 bottom-0 hidden gap-4 opacity-20 sm:flex">
          {[40, 52, 40].map((h, i) => (
            <span key={i} className="w-24 rounded-t-full border-2 border-b-0 border-amber" style={{ height: `${h * 4}px` }} />
          ))}
        </div>
        <div className={`relative mx-auto ${width} px-4 pt-5 pb-14 sm:px-6 sm:pt-8 sm:pb-16`}>
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="bg-brand flex size-12 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-wine ring-2 ring-white/60">
              {initials(person.name)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-base font-medium">{t('hi', { name: person.name })}</p>
              {person.city && (
                <p className="truncate text-xs text-white/75">
                  <Icon name="mapPin" className="mr-1" />
                  {person.city}
                </p>
              )}
            </div>
          </div>
          <div className="mt-6 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <h1 className="font-display text-4xl leading-tight text-balance sm:text-5xl">{title}</h1>
              {subtitle && <p className="mt-2 text-base text-white/80">{subtitle}</p>}
            </div>
            {actions}
          </div>
        </div>
      </header>
      <div className="relative -mt-7 rounded-t-[2rem] bg-white">
        <div className={`mx-auto ${width} px-4 pt-5 pb-28 sm:px-6 sm:pt-8 lg:pb-16`}>{children}</div>
      </div>
    </>
  )
}
