import type { useTranslations } from 'next-intl'

import { phaseTiming, type PhasePlan, type PhaseTiming } from '@/lib/tasks/phases'

import { optionLabel } from './options'

type PhasesT = ReturnType<typeof useTranslations<'Phases'>>
type OptionsT = ReturnType<typeof useTranslations<'Options'>>

export type PhaseInfo = {
  /** "Foundations" */
  name: string
  /** "18 Feb – 17 Mar 2027", or null without a plan */
  dates: string | null
  /** "Happening now" / "Ended" / "Coming up", or null without a plan */
  status: string | null
  state: PhaseTiming['state'] | null
}

/** A phase's name, plus its dates and status in this wedding's plan (for the info tooltip). */
export function phaseInfo(t: PhasesT, to: OptionsT, phase: string, plan: PhasePlan | null, today: string, locale: string): PhaseInfo {
  const name = optionLabel(to, 'timelinePhase', phase)
  const timing = phaseTiming(phase, plan, today)
  if (!timing) return { name, dates: null, status: null, state: null }
  const fmt = (day: string, year: boolean) =>
    new Date(`${day}T12:00:00Z`).toLocaleDateString(locale, { day: 'numeric', month: 'short', ...(year ? { year: 'numeric' } : {}), timeZone: 'UTC' })
  const dates = timing.from === timing.to ? fmt(timing.to, true) : t('range', { from: fmt(timing.from, false), to: fmt(timing.to, true) })
  return { name, dates, status: t(`state.${timing.state}`), state: timing.state }
}
