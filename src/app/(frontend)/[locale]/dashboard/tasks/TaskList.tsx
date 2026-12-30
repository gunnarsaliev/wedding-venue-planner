'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState } from 'react'

import { Icon } from '@/components/ui/Icon'
import { INTL_LOCALE } from '@/i18n/locales'
import { optionLabel } from '@/i18n/options'
import { phaseInfo } from '@/i18n/phases'
import { TASK_STATUSES, type TaskStatus, type TimelinePhase } from '@/lib/constants'
import { isOverdue, type TaskItem, type TaskPerson } from '@/lib/tasks/logic'
import type { PhasePlan } from '@/lib/tasks/phases'

import { PhaseName } from './PhaseName'
import { Avatar, DoneToggle, MenuHeading, MenuOption, Popover } from './task-ui'

/**
 * The checklist as a card list: a round check, the title, and who is
 * responsible with the due date. A click on the text opens the task; the row
 * menu changes its status or deletes it (asking first).
 */

export type TaskGroup = { key: string; label: string | null; tasks: TaskItem[] }
type GroupMode = 'phase' | 'status' | 'none'

export function TaskList({
  groups,
  group,
  today,
  plan,
  me,
  personById,
  canManage,
  onOpen,
  onStatus,
  onDelete,
  onNew,
}: {
  groups: TaskGroup[]
  group: GroupMode
  today: string
  plan: PhasePlan | null
  me: TaskPerson
  personById: Map<number, TaskPerson>
  canManage: boolean
  onOpen: (id: number) => void
  onStatus: (task: TaskItem, status: TaskStatus) => void
  onDelete: (task: TaskItem) => void
  onNew: (defaults: Partial<TaskItem>) => void
}) {
  const t = useTranslations('Tasks')
  const to = useTranslations('Options')
  const tp = useTranslations('Phases')
  const intl = INTL_LOCALE[useLocale()]

  const dateLabel = (day: string) =>
    new Date(`${day}T12:00:00Z`).toLocaleDateString(intl, { day: 'numeric', month: 'short', year: day.slice(0, 4) === today.slice(0, 4) ? undefined : 'numeric', timeZone: 'UTC' })

  return (
    <div className="mt-4 space-y-5">
      {groups.map((g) => (
        <section key={g.key}>
          {g.label && (
            <div className="mb-2 flex items-center gap-2 px-2">
              <h2 className="text-sm font-semibold">
                {group === 'phase' && g.key !== 'none' ? <PhaseName info={phaseInfo(tp, to, g.key, plan, today, intl)} /> : g.label}
              </h2>
              <span className="text-xs text-charcoal/60 tabular-nums">{g.tasks.length}</span>
              {canManage && (
                <button
                  type="button"
                  onClick={() => onNew(group === 'phase' ? { timelinePhase: g.key === 'none' ? null : (g.key as TimelinePhase) } : { status: g.key as TaskStatus })}
                  aria-label={t('newIn', { group: g.label })}
                  className="ml-auto flex size-8 items-center justify-center rounded-full text-charcoal/55 transition hover:bg-mist hover:text-charcoal"
                >
                  <Icon name="plus" />
                </button>
              )}
            </div>
          )}

          <ul className="rounded-3xl border border-linen p-2">
            {g.tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                people={task.assignedTo.flatMap((id) => personById.get(id) ?? [])}
                me={me}
                overdue={isOverdue(task, today)}
                due={task.dueDate ? dateLabel(task.dueDate) : ''}
                canManage={canManage}
                onOpen={() => onOpen(task.id)}
                onStatus={(status) => onStatus(task, status)}
                onDelete={() => onDelete(task)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}

function TaskRow({
  task,
  people,
  me,
  overdue,
  due,
  canManage,
  onOpen,
  onStatus,
  onDelete,
}: {
  task: TaskItem
  people: TaskPerson[]
  me: TaskPerson
  overdue: boolean
  due: string
  canManage: boolean
  onOpen: () => void
  onStatus: (status: TaskStatus) => void
  onDelete: () => void
}) {
  const t = useTranslations('Tasks')
  const to = useTranslations('Options')
  const [confirming, setConfirming] = useState(false)
  const done = task.status === 'done'
  const subDone = task.subtasks.filter((s) => s.done).length

  const firstName = (p: TaskPerson) => (p.id === me.id ? t('you') : p.name.split(' ')[0])
  // "You" first, so your own tasks are easy to spot
  const sorted = [...people].sort((a, b) => Number(b.id === me.id) - Number(a.id === me.id))
  const who = sorted.length === 0 ? t('unassigned') : `${firstName(sorted[0])}${sorted.length > 1 ? ` +${sorted.length - 1}` : ''}`

  return (
    <li className="flex items-center gap-3 rounded-2xl p-2 transition-colors hover:bg-mist">
      <DoneToggle
        size="lg"
        done={done}
        priority={task.priority === 'urgent' ? 'urgent' : 'low'}
        label={done ? t('markNotDone', { title: task.title }) : t('markDone', { title: task.title })}
        onToggle={() => onStatus(done ? 'todo' : 'done')}
      />

      <button type="button" onClick={onOpen} className="ml-2 min-w-0 flex-1 text-left focus-visible:outline-2 focus-visible:outline-gold">
        <span className={`block truncate text-base font-medium ${done ? 'text-charcoal/45 line-through' : ''}`}>{task.title}</span>
        <span className="mt-1 flex items-center gap-2 text-sm text-charcoal/65">
          <span className="flex shrink-0 -space-x-1.5" title={sorted.map((p) => p.name).join(', ') || undefined}>
            {sorted.length === 0 ? <Avatar person={null} size="size-6" /> : sorted.slice(0, 3).map((p) => <Avatar key={p.id} person={p} size="size-6" />)}
          </span>
          <span className="truncate">
            {who}
            {done ? (
              ` · ${t('done')}`
            ) : (
              <>
                {due && <span className={overdue ? 'font-medium text-red-800' : ''}> · {overdue ? t('overdueOn', { date: due }) : t('due', { date: due })}</span>}
                {task.status !== 'todo' && ` · ${optionLabel(to, 'taskStatus', task.status)}`}
              </>
            )}
          </span>
          {task.subtasks.length > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs tabular-nums" title={t('subtasks.title')}>
              <Icon name="listChecks" />
              {subDone}/{task.subtasks.length}
            </span>
          )}
          {task.commentCount > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 text-xs tabular-nums">
              <Icon name="chatDots" />
              <span className="sr-only">{t('comments.count', { count: task.commentCount })}</span>
              <span aria-hidden="true">{task.commentCount}</span>
            </span>
          )}
        </span>
      </button>

      {/* Phones: a heart that lights up once the task is done (decoration, not a button) */}
      <Icon name="heartOutline" className={`mr-2 shrink-0 text-xl lg:hidden ${done ? 'text-berry' : 'text-charcoal/20'}`} />

      <div className="hidden lg:block">
        <Popover
          label={t('rowMenu', { title: task.title })}
          button={<Icon name="dotsVertical" />}
          buttonClassName="flex size-10 shrink-0 items-center justify-center rounded-full text-lg text-charcoal/55 transition hover:bg-linen hover:text-charcoal"
          align="end"
          panelClassName="w-52"
        >
          {(close) => (
            <>
              <MenuHeading>{t('fields.status')}</MenuHeading>
              {TASK_STATUSES.map((s) => (
                <MenuOption
                  key={s}
                  multi={false}
                  selected={task.status === s}
                  onClick={() => {
                    close()
                    if (s !== task.status) onStatus(s)
                  }}
                >
                  {optionLabel(to, 'taskStatus', s)}
                </MenuOption>
              ))}
              {canManage && (
                <button
                  type="button"
                  onClick={() => {
                    if (!confirming) return setConfirming(true)
                    close()
                    onDelete()
                  }}
                  onBlur={() => setConfirming(false)}
                  className="mt-1 flex min-h-10 w-full items-center gap-2 rounded-lg border-t border-linen px-2 text-left text-sm text-red-800 hover:bg-red-50"
                >
                  <Icon name="trash" />
                  {confirming ? t('deleteShort') : t('delete')}
                </button>
              )}
            </>
          )}
        </Popover>
      </div>
    </li>
  )
}
