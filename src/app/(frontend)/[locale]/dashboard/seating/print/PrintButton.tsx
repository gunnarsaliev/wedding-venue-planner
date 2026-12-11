'use client'

import { Icon } from '@/components/ui/Icon'

export function PrintButton({ label }: { label: string }) {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-10 items-center gap-1.5 bg-charcoal px-4 text-[11px] tracking-[0.15em] text-ivory uppercase transition hover:bg-sage print:hidden"
    >
      <Icon name="printer" />
      {label}
    </button>
  )
}
