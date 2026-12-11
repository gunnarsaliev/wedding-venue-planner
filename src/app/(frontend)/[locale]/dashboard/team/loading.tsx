import { useTranslations } from 'next-intl'

import { LoadingRegion, Skeleton } from '@/components/ui/Skeleton'

export default function TeamLoading() {
  const t = useTranslations('Team')
  return (
    <LoadingRegion label={t('loading')} className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
      <Skeleton className="h-4 w-28" />
      <div className="mt-2 border-b border-linen pb-6">
        <Skeleton className="h-3 w-36" />
        <Skeleton className="mt-3 h-11 w-56" />
      </div>
      <div className="mt-6 space-y-3">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-24 w-full" />
        ))}
      </div>
    </LoadingRegion>
  )
}
