'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useMemo } from 'react'

import { Icon } from '@/components/ui/Icon'
import { useStoredFlag } from '@/hooks/useStoredFlag'
import {
  ProjectList6,
  type ScheduleMarker,
  type ScheduleRow,
  type ScheduleStatus,
} from '@/components/project-list6'
import { INTL_LOCALE } from '@/i18n/locales'
import { optionLabel } from '@/i18n/options'
import { phaseInfo } from '@/i18n/phases'
import type { PhasePlan } from '@/lib/tasks/phases'
import { isOverdue, scheduleRange, type TaskItem, type TaskPerson } from '@/lib/tasks/logic'

import { PhaseName } from './PhaseName'
import { AvatarStack, toolBtnCls } from './task-ui'

/** The board's Timeline view: each task as a bar from when it was added to when it's due (or was done). */
export function TaskSchedule({
  tasks,
  today,
  weddingDay,
  plan,
  personById,
  onOpen,
}: {
  tasks: TaskItem[]
  today: string
  /** yyyy-mm-dd or "" */
  weddingDay: string
  plan: PhasePlan | null
  personById: Map<number, TaskPerson>
  onOpen: (id: number) => void
}) {
  const t = useTranslations('Tasks')
  const to = useTranslations('Options')
  const tp = useTranslations('Phases')
  const locale = useLocale()
  const [expanded, setExpanded] = useStoredFlag('vv-tasks-timeline-expanded')

  const rows = useMemo<ScheduleRow[]>(
    () =>
      tasks.map((task) => {
        const done = task.status === 'done'
        const late = isOverdue(task, today)
        const status: ScheduleStatus = done
          ? 'done'
          : late
            ? 'late'
            : task.status === 'todo'
              ? 'planned'
              : 'active'
        const end = done ? task.doneOn || task.dueDate || today : task.dueDate || null
        const people = task.assignedTo.flatMap((id) => personById.get(id) ?? [])
        const category = task.category ? optionLabel(to, 'taskCategory', task.category) : ''
        const meta =
          task.timelinePhase || category ? (
            <>
              {task.timelinePhase && <PhaseName info={phaseInfo(tp, to, task.timelinePhase, plan, today, INTL_LOCALE[locale])} />}
              {category && <span className={`truncate ${task.timelinePhase ? "before:mx-1 before:content-['·']" : ''}`}>{category}</span>}
            </>
          ) : undefined
        return {
          id: task.id,
          name: task.title,
          meta,
          people: people.length ? <AvatarStack people={people} /> : undefined,
          status,
          statusLabel: late ? t('overdue') : optionLabel(to, 'taskStatus', task.status),
          start: task.addedOn || null,
          end,
          onSelect: () => onOpen(task.id),
        }
      }),
    [tasks, today, plan, locale, personById, to, tp, t, onOpen],
  )

  const { rangeStart, rangeEnd } = useMemo(
    () =>
      scheduleRange(
        rows.flatMap((r) => (r.end ? [r.start ?? r.end, r.end] : [])),
        today,
        weddingDay,
      ),
    [rows, today, weddingDay],
  )

  const markers: ScheduleMarker[] = [
    { day: today, label: t('timeline.today'), tone: 'today' },
    ...(weddingDay
      ? [
          {
            day: weddingDay,
            label: t('timeline.weddingDay'),
            icon: 'heart' as const,
            tone: 'gold' as const,
          },
        ]
      : []),
  ]

  return (
    <div className="mt-6">
      <div className="mb-3 flex justify-end">
        <button
          type="button"
          aria-pressed={expanded}
          onClick={() => setExpanded((e) => !e)}
          className={toolBtnCls}
        >
          <Icon name={expanded ? 'arrowsIn' : 'arrowsOut'} />
          {expanded ? t('timeline.collapse') : t('timeline.expand')}
        </button>
      </div>
      <ProjectList6
        expanded={expanded}
        rows={rows}
        rangeStart={rangeStart}
        rangeEnd={rangeEnd}
        markers={markers}
        locale={INTL_LOCALE[locale]}
        labels={{
          item: t('columns.task'),
          people: t('fields.people'),
          status: t('fields.status'),
          noDates: t('timeline.noDate'),
          duration: (days) => t('timeline.duration', { days }),
        }}
      />
    </div>
  )
}
