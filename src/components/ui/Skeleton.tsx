import { useTranslations } from 'next-intl'

import { cardCls } from './styles'

/** A shimmering placeholder block (Tailwind's pulse; reduced motion keeps it still). */
export function Skeleton({ className = '' }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse bg-linen/70 motion-reduce:animate-none ${className}`} />
}

/** Announces the loading state once for screen readers; the skeleton itself is hidden from them. */
export function LoadingRegion({ label, children, className = '' }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  )
}

export function CardSkeleton({ className = '', lines = 3 }: { className?: string; lines?: number }) {
  return (
    <div aria-hidden="true" className={`${cardCls} p-5 sm:p-8 ${className}`}>
      <Skeleton className="h-3 w-32" />
      <Skeleton className="mt-3 h-8 w-56" />
      <div className="mt-6 space-y-3">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className={`h-4 ${i % 3 === 2 ? 'w-2/3' : 'w-full'}`} />
        ))}
      </div>
    </div>
  )
}

/** The dashboard workspace body: header, finances, venues, tasks, guests + timeline. */
export function WorkspaceSkeleton() {
  const t = useTranslations('Common')
  return (
    <LoadingRegion label={t('loadingWorkspace')}>
      <div className="flex flex-wrap items-end justify-between gap-6 border-b border-linen pb-8">
        <div>
          <Skeleton className="h-3 w-40" />
          <Skeleton className="mt-3 h-11 w-72 max-w-full" />
          <Skeleton className="mt-3 h-4 w-56" />
        </div>
        <Skeleton className="h-14 w-24" />
      </div>
      <CardSkeleton className="mt-8 sm:mt-10" lines={4} />
      <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <CardSkeleton key={i} lines={5} />
        ))}
      </div>
      <CardSkeleton className="mt-8 sm:mt-10" lines={6} />
      <div className="mt-8 grid gap-6 sm:mt-10 lg:grid-cols-2">
        <CardSkeleton lines={4} />
        <CardSkeleton lines={4} />
      </div>
    </LoadingRegion>
  )
}

/** Portfolio cards for agency planners. */
export function PortfolioCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div aria-hidden="true" className="-mx-4 mt-6 flex gap-4 overflow-hidden px-4 pt-1 pb-3 sm:mx-0 sm:px-0">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="w-[78vw] max-w-64 shrink-0 border border-linen bg-paper p-5 sm:w-64">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mt-2 h-3 w-28" />
          <Skeleton className="mt-5 h-1 w-full" />
          <Skeleton className="mt-2 h-3 w-24" />
        </div>
      ))}
    </div>
  )
}
