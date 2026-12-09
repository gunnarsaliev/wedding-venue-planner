import { useTranslations } from 'next-intl'

import { CardSkeleton, LoadingRegion, Skeleton } from '@/components/ui/Skeleton'

export default function OnboardingLoading() {
  const t = useTranslations('Common')
  return (
    <LoadingRegion label={t('loadingSetup')} className="mx-auto max-w-3xl px-4 pt-10 sm:px-6 sm:pt-16">
      <Skeleton className="mx-auto h-3 w-40" />
      <Skeleton className="mx-auto mt-4 h-11 w-80 max-w-full" />
      <CardSkeleton className="mt-10" lines={5} />
    </LoadingRegion>
  )
}
