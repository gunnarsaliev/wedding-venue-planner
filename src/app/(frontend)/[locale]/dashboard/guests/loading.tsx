import { useTranslations } from 'next-intl'

import { LoadingRegion, Skeleton } from '@/components/ui/Skeleton'

export default function GuestsLoading() {
  const t = useTranslations('Common')
  return (
    <LoadingRegion label={t('loadingGuests')} className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
      <Skeleton className="h-4 w-28" />
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4 border-b border-linen pb-6">
        <div>
          <Skeleton className="h-3 w-36" />
          <Skeleton className="mt-3 h-11 w-56" />
        </div>
        <Skeleton className="h-10 w-full sm:max-w-sm" />
      </div>
      <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16" />
        ))}
      </div>
      <Skeleton className="mt-6 h-12 w-full" />
      <div className="mt-4 space-y-2">
        {Array.from({ length: 8 }, (_, i) => (
          <div key={i} className="flex items-center justify-between gap-4 border border-linen bg-paper px-4 py-3">
            <div className="flex-1">
              <Skeleton className="h-5 w-48 max-w-full" />
              <Skeleton className="mt-2 h-3 w-32" />
            </div>
            <Skeleton className="h-8 w-24" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  )
}
