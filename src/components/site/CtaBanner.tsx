import { getTranslations } from 'next-intl/server'

import { Icon } from '@/components/ui/Icon'
import { btnPrimary, eyebrowCls } from '@/components/ui/styles'
import { Link } from '@/i18n/navigation'

/** Sign-up call to action shown at the end of landing pages and articles. */
export async function CtaBanner() {
  const t = await getTranslations('Site.cta')
  return (
    <aside className="relative mt-16 overflow-hidden border border-linen bg-paper px-6 py-10 text-center sm:px-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/60 to-transparent" />
      <p className={eyebrowCls}>{t('eyebrow')}</p>
      <h2 className="mx-auto mt-3 max-w-xl font-serif text-3xl leading-tight font-medium text-balance">{t('title')}</h2>
      <p className="mx-auto mt-3 max-w-lg text-charcoal/75">{t('body')}</p>
      <div className="mt-7 flex flex-col items-center justify-center gap-4 sm:flex-row">
        <Link href="/register" className={`${btnPrimary} group inline-flex items-center gap-2`}>
          {t('button')}
          <Icon name="arrowRight" className="transition-transform group-hover:translate-x-1" />
        </Link>
        <Link href="/faq" className="text-sm text-sage underline decoration-gold/50 underline-offset-4 hover:text-gold">
          {t('secondary')}
        </Link>
      </div>
    </aside>
  )
}
