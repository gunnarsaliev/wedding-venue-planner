import { WorkspaceSkeleton } from '@/components/ui/Skeleton'

export default function DashboardLoading() {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
      <WorkspaceSkeleton />
    </div>
  )
}
