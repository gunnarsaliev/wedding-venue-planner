'use client'

import { useTranslations } from 'next-intl'

import { InfoTip } from '@/components/ui/InfoTip'
import type { PhaseInfo } from '@/i18n/phases'

const STATE_DOT = { past: 'bg-charcoal/35', now: 'bg-gold', future: 'border border-charcoal/40' } as const

/** Just the "i" tooltip with a phase's status and dates. */
export function PhaseDates({ info }: { info: PhaseInfo }) {
  const t = useTranslations('Phases')
  if (!info.dates) return null
  return (
    <InfoTip label={t('datesOf', { name: info.name })}>
      <span className="flex items-center gap-1.5 font-medium">
        {info.state && <span aria-hidden="true" className={`size-1.5 rounded-full ${STATE_DOT[info.state]}`} />}
        {info.status}
      </span>
      <span className="block text-charcoal/75">{info.dates}</span>
    </InfoTip>
  )
}

/** A phase's name with an "i" tooltip holding its dates and status. */
export function PhaseName({ info, className = '' }: { info: PhaseInfo; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 ${className}`}>
      {info.name}
      <PhaseDates info={info} />
    </span>
  )
}
