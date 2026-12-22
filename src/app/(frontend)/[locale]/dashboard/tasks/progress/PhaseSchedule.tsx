'use client'

import { useLocale, useTranslations } from 'next-intl'

import { ProjectList6, type ScheduleRow } from '@/components/project-list6'
import { INTL_LOCALE } from '@/i18n/locales'
import { phaseInfo } from '@/i18n/phases'
import type { TimelinePhase } from '@/lib/constants'
import { phaseWindows, type PhasePlan } from '@/lib/tasks/phases'
import { scheduleRange, type PhaseSchedule as Phase, type TaskPerson } from '@/lib/tasks/logic'

import { PhaseDates } from '../PhaseName'
import { AvatarStack } from '../task-ui'

/** The progress page's schedule: one bar per phase, from its first task added to its last due date. */
export function PhaseSchedule({
  phases,
  people,
  today,
  weddingDay,
  plan,
}: {
  phases: Phase<string>[]
  people: TaskPerson[]
  today: string
  weddingDay: string
  /** With a plan, each bar is the phase's planned window; otherwise its tasks' span. */
  plan: PhasePlan | null
}) {
  const t = useTranslations('Progress')
  const tt = useTranslations('Tasks')
  const to = useTranslations('Options')
  const tp = useTranslations('Phases')
  const locale = useLocale()
  const personById = new Map(people.map((p) => [p.id, p]))
  const windows = plan ? phaseWindows(plan) : null

  const rows: ScheduleRow[] = phases.map((p) => {
    const assignees = p.assignees.flatMap((id) => personById.get(id) ?? [])
    const info = p.phase ? phaseInfo(tp, to, p.phase, plan, today, INTL_LOCALE[locale]) : null
    const window = plan && p.phase ? windows?.[p.phase as TimelinePhase] : undefined
    return {
      id: p.phase ?? 'none',
      name: info ? info.name : t('noPhase'),
      nameExtra: info?.dates ? <PhaseDates info={info} /> : undefined,
      meta: (
        <span className="inline-flex items-center gap-2">
          <span className="tabular-nums">{t('doneOf', { done: p.done, total: p.total })}</span>
          <span aria-hidden="true" className="inline-block h-1 w-14 bg-linen">
            <span className={`block h-full ${p.done === p.total ? 'bg-sage' : 'bg-gold'}`} style={{ width: `${Math.round((p.done / p.total) * 100)}%` }} />
          </span>
        </span>
      ),
      people: assignees.length ? <AvatarStack people={assignees} /> : undefined,
      status: p.status,
      statusLabel: t(`phaseStatus.${p.status}`),
      start: (window ? window.from : p.start) || null,
      end: (window ? window.to : p.end) || null,
    }
  })

  const { rangeStart, rangeEnd } = scheduleRange([...phases.flatMap((p) => (p.end ? [p.start, p.end] : [])), ...(windows ? Object.values(windows).flatMap((w) => [w.from, w.to]) : [])], today, weddingDay)

  return (
    <ProjectList6
      className="mt-6"
      rows={rows}
      rangeStart={rangeStart}
      rangeEnd={rangeEnd}
      markers={[
        { day: today, label: tt('timeline.today'), tone: 'today' },
        ...(weddingDay ? [{ day: weddingDay, label: tt('timeline.weddingDay'), icon: 'heart' as const, tone: 'gold' as const }] : []),
      ]}
      locale={INTL_LOCALE[locale]}
      labels={{
        item: t('phase'),
        people: tt('fields.people'),
        status: tt('fields.status'),
        noDates: tt('timeline.noDate'),
        duration: (days) => tt('timeline.duration', { days }),
      }}
    />
  )
}
