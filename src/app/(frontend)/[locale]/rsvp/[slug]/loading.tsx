import { useTranslations } from 'next-intl'

import { CardSkeleton, LoadingRegion, Skeleton } from '@/components/ui/Skeleton'

/** Covers /rsvp/[slug] and the personal /rsvp/[slug]/[guest] links. */
export default function RsvpLoading() {
  const t = useTranslations('Common')
  return (
    <LoadingRegion label={t('loadingInvitation')} className="mx-auto max-w-3xl px-4 pt-10 sm:px-6 sm:pt-16">
      <div className="text-center">
        <Skeleton className="mx-auto size-16 rounded-full" />
        <Skeleton className="mx-auto mt-6 h-3 w-32" />
        <Skeleton className="mx-auto mt-4 h-12 w-96 max-w-full" />
        <div className="mx-auto my-6 h-px w-16 bg-gold" />
        <Skeleton className="mx-auto h-6 w-64" />
      </div>
      <CardSkeleton className="mt-14" lines={6} />
    </LoadingRegion>
  )
}
