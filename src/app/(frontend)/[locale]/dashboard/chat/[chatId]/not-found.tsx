import { useTranslations } from 'next-intl'

import { btnPrimary } from '@/components/ui/styles'
import { Link } from '@/i18n/navigation'
import { CHAT_PATH } from '@/lib/eve'

/** Deleted, never existed, or someone else's: deliberately the same answer. */
export default function ChatNotFound() {
  const t = useTranslations('Eve')
  return (
    <div className="flex min-h-[80dvh] flex-col items-center justify-center px-6 text-center">
      <h1 className="text-3xl">{t('chatNotFound')}</h1>
      <p className="mt-3 max-w-md text-charcoal/75">{t('chatNotFoundText')}</p>
      <Link href={CHAT_PATH} className={`${btnPrimary} mt-8`}>
        {t('newChat')}
      </Link>
    </div>
  )
}
