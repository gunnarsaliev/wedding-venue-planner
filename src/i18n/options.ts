import type { useTranslations } from 'next-intl'

/** Option groups in messages `Options.*` (DB values stay English; only labels are translated). */
export type OptionGroup =
  | 'rsvpStatus'
  | 'guestType'
  | 'guestSide'
  | 'taskCategory'
  | 'timelinePhase'
  | 'taskStatus'
  | 'taskPriority'
  | 'expenseCategory'
  | 'paymentStatus'
  | 'fundingSource'
  | 'fundingStatus'
  | 'venueType'
  | 'venueStatus'
  | 'timelineAudience'

type OptionsT = ReturnType<typeof useTranslations<'Options'>>

/**
 * Label for a stored select value, e.g. optionLabel(t, 'rsvpStatus', 'Attending') → "Ще присъства".
 * Unknown values (custom data, typos) are shown as stored.
 */
export function optionLabel(t: OptionsT, group: OptionGroup, value: string | null | undefined): string {
  if (!value) return ''
  const key = `${group}.${value}` as Parameters<OptionsT>[0]
  return t.has(key) ? t(key) : value
}
