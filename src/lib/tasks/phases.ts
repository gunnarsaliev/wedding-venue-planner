import { TIMELINE_PHASES, type TimelinePhase } from '@/lib/constants'

/**
 * Checklist phases fitted to the real preparation time: from when planning
 * started (the wedding was created; at most a year before the wedding) to the
 * wedding day. The last 7 days are the wedding week; the time before it is
 * split into four equal phases, in order:
 *
 *   Foundations → Bookings & guests → The details → Final touches → Wedding week
 *
 * (stored as the legacy values "9-12 Months Out" … "Wedding Week").
 * Days are yyyy-mm-dd UTC calendar days.
 */

export type PhasePlan = { start: string; wedding: string }

export type PhaseWindow = { from: string; to: string }

export type PhaseTiming = PhaseWindow & { state: 'past' | 'now' | 'future' }

const DAY = 86_400_000
const WEEK = 7
const MAX_PLAN_DAYS = 365

const time = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return Date.UTC(y, m - 1, d)
}
const iso = (t: number) => new Date(t).toISOString().slice(0, 10)
const plus = (day: string, days: number) => iso(time(day) + days * DAY)

/**
 * The plan for a wedding on `weddingDay` whose planning began on `startedOn`
 * (yyyy-mm-dd or ISO). Null without a wedding date or with the wedding passed
 * before planning began.
 */
export function phasePlan(weddingDay: string, startedOn: string | null | undefined): PhasePlan | null {
  if (!weddingDay) return null
  const earliest = plus(weddingDay, -MAX_PLAN_DAYS)
  let start = startedOn ? iso(new Date(startedOn).getTime()) : earliest
  if (Number.isNaN(time(start))) start = earliest
  if (start < earliest) start = earliest
  if (start >= weddingDay) return null
  return { start, wedding: weddingDay }
}

/** Each phase's days (inclusive). Short plans still give every phase at least a day where possible. */
export function phaseWindows(plan: PhasePlan): Record<TimelinePhase, PhaseWindow> {
  const total = Math.round((time(plan.wedding) - time(plan.start)) / DAY)
  const week = Math.min(WEEK, Math.max(1, Math.floor(total / 5)))
  const weekFrom = plus(plan.wedding, -week + 1)
  const before = Math.max(0, total - week + 1) // days from start up to the wedding week
  const cut = (i: number) => plus(plan.start, Math.round((before * i) / 4))
  const windows = {} as Record<TimelinePhase, PhaseWindow>
  TIMELINE_PHASES.forEach((phase, i) => {
    if (phase === 'Wedding Week') windows[phase] = { from: weekFrom, to: plan.wedding }
    else {
      const from = cut(i)
      const to = plus(cut(i + 1), -1)
      windows[phase] = { from, to: to < from ? from : to }
    }
  })
  return windows
}

/** Where `phase` sits relative to `today`; null without a plan or for an unknown phase. */
export function phaseTiming(phase: string, plan: PhasePlan | null, today: string): PhaseTiming | null {
  if (!plan || !(TIMELINE_PHASES as readonly string[]).includes(phase)) return null
  const window = phaseWindows(plan)[phase as TimelinePhase]
  const state = today > window.to ? 'past' : today < window.from ? 'future' : 'now'
  return { ...window, state }
}

/** The phase `today` falls in (null before planning or after the wedding). */
export function currentPhase(plan: PhasePlan | null, today: string): TimelinePhase | null {
  if (!plan) return null
  const windows = phaseWindows(plan)
  return TIMELINE_PHASES.find((p) => today >= windows[p].from && today <= windows[p].to) ?? null
}
