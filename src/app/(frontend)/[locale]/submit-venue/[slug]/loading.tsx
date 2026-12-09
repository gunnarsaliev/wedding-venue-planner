import { useTranslations } from 'next-intl'

import { CardSkeleton, LoadingRegion, Skeleton } from '@/components/ui/Skeleton'

export default function SubmitVenueLoading() {
  const t = useTranslations('Common')
  return (
    <LoadingRegion label={t('loadingQuestionnaire')} className="mx-auto max-w-3xl px-4 pt-10 sm:px-6 sm:pt-16">
      <div className="text-center">
        <Skeleton className="mx-auto h-3 w-40" />
        <Skeleton className="mx-auto mt-5 h-12 w-96 max-w-full" />
        <Skeleton className="mx-auto mt-3 h-4 w-56" />
        <div className="mx-auto my-7 h-px w-16 bg-gold" />
        <Skeleton className="mx-auto h-5 w-[28rem] max-w-full" />
      </div>
      <CardSkeleton className="mt-14" lines={8} />
    </LoadingRegion>
  )
}
