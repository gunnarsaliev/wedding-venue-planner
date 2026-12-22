import { useTranslations } from 'next-intl'

import { LoadingRegion, Skeleton } from '@/components/ui/Skeleton'

export default function TasksLoading() {
  const t = useTranslations('Tasks')
  return (
    <LoadingRegion label={t('loading')} className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
      <Skeleton className="h-4 w-28" />
      <div className="mt-2 border-b border-linen pb-6">
        <Skeleton className="h-3 w-36" />
        <Skeleton className="mt-3 h-11 w-56" />
        <Skeleton className="mt-3 h-4 w-80 max-w-full" />
      </div>
      <div className="mt-6 grid gap-2 sm:grid-cols-[1.6fr_1fr_1fr_1fr]">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
      <Skeleton className="mt-6 h-10 w-full" />
      <div className="mt-3 flex gap-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-9 w-24" />
        ))}
      </div>
      <Skeleton className="mt-8 h-6 w-44" />
      <div className="mt-3 divide-y divide-linen">
        {Array.from({ length: 7 }, (_, i) => (
          <div key={i} className="flex items-center gap-3 py-3">
            <Skeleton className="size-[22px] rounded-full" />
            <div className="flex-1">
              <Skeleton className="h-5 w-56 max-w-full" />
              <Skeleton className="mt-2 h-3 w-32" />
            </div>
            <Skeleton className="h-7 w-28" />
          </div>
        ))}
      </div>
    </LoadingRegion>
  )
}
