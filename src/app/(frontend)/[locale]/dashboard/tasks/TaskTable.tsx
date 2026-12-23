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
import { Avatar, DoneToggle, PRIORITY_STYLE, STATUS_STYLE } from './task-ui'

/**
 * The checklist as a spreadsheet (layout after conversion-century's tasks
 * table): gridlines, a sticky task column with #id, and columns for status,
 * priority, due date, people, phase and category. Groups become heading rows.
 * A row click opens the task; status changes inline; delete asks first.
 */

export type TableGroup = { key: string; label: string | null; tasks: TaskItem[] }
type GroupMode = 'phase' | 'status' | 'none'

const cell = 'h-12 border-r border-b border-linen px-3 align-middle text-sm text-charcoal/85 transition-colors group-hover:bg-white last:border-r-0'
const head = 'h-10 border-r border-b border-linen bg-ivory px-3 text-left text-[10px] font-medium tracking-[0.2em] whitespace-nowrap text-charcoal/60 uppercase last:border-r-0'

export function TaskTable({
  groups,
  group,
  today,
  plan,
  personById,
  canManage,
  onOpen,
  onStatus,
  onDelete,
  onNew,
}: {
  groups: TableGroup[]
  group: GroupMode
  today: string
  plan: PhasePlan | null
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
  const locale = useLocale()
  const intl = INTL_LOCALE[locale]
  const [confirming, setConfirming] = useState<number | null>(null)

  const showPhase = group !== 'phase'
  const columns = [
    { key: 'status', label: t('fields.status'), width: 'min-w-36' },
    { key: 'priority', label: t('fields.priority'), width: 'min-w-28' },
    { key: 'dueDate', label: t('fields.dueDate'), width: 'min-w-32' },
    { key: 'people', label: t('fields.people'), width: 'min-w-44' },
    ...(showPhase ? [{ key: 'phase', label: t('fields.phase'), width: 'min-w-40' }] : []),
    { key: 'category', label: t('fields.category'), width: 'min-w-48' },
  ]
  const span = columns.length + 1
  const dateLabel = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(intl, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

  return (
    <div className="mt-4 overflow-x-auto border border-linen bg-paper">
      <table className="w-full min-w-[68rem] border-separate border-spacing-0">
        <thead>
          <tr>
            <th scope="col" className={`${head} sticky left-0 z-20 min-w-[22rem]`}>
              {t('columns.task')}
            </th>
            {columns.map((c) => (
              <th key={c.key} scope="col" className={`${head} ${c.width}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>

        {groups.map((g) => {
          const groupDone = g.tasks.filter((task) => task.status === 'done').length
          return (
            <tbody key={g.key}>
              {g.label && (
                <tr>
                  <th colSpan={span} scope="colgroup" className="border-b border-linen bg-linen/40 px-3 py-2 text-left font-normal">
                    {/* Sticky so the heading stays in view while the table scrolls sideways */}
                    <div className="sticky left-3 flex w-fit max-w-[calc(100vw-4rem)] items-center gap-3">
                      <span className="font-serif text-lg font-medium">
                        {group === 'phase' && g.key !== 'none' ? <PhaseName info={phaseInfo(tp, to, g.key, plan, today, intl)} /> : g.label}
                      </span>
                      <span className="text-xs text-charcoal/60 tabular-nums">
                        {groupDone > 0 ? t('groupDone', { done: groupDone, total: g.tasks.length }) : g.tasks.length}
                      </span>
                      {canManage && group !== 'none' && (
                        <button
                          type="button"
                          onClick={() =>
                            onNew(group === 'phase' ? { timelinePhase: g.key === 'none' ? null : (g.key as TimelinePhase) } : { status: g.key as TaskStatus })
                          }
                          aria-label={t('newIn', { group: g.label })}
                          className="flex size-7 items-center justify-center text-charcoal/55 transition hover:text-sage"
                        >
                          <Icon name="plus" />
                        </button>
                      )}
                    </div>
                  </th>
                </tr>
              )}

              {g.tasks.map((task) => {
                const done = task.status === 'done'
                const overdue = isOverdue(task, today)
                const subDone = task.subtasks.filter((s) => s.done).length
                const people = task.assignedTo.flatMap((id) => personById.get(id) ?? [])
                return (
                  <tr key={task.id} onClick={() => onOpen(task.id)} className="group cursor-pointer">
                    {/* Task */}
                    <td className={`${cell} sticky left-0 z-10 bg-paper`}>
                      <div className="flex items-center gap-3">
                        <span onClick={(e) => e.stopPropagation()}>
                          <DoneToggle
                            done={done}
                            priority={task.priority}
                            label={done ? t('markNotDone', { title: task.title }) : t('markDone', { title: task.title })}
                            onToggle={() => onStatus(task, done ? 'todo' : 'done')}
                          />
                        </span>
                        <span className="shrink-0 text-[10px] font-medium tracking-[0.12em] text-charcoal/45 tabular-nums">#{task.id}</span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            onOpen(task.id)
                          }}
                          className={`min-w-0 truncate text-left font-serif text-base leading-snug focus-visible:outline-2 focus-visible:outline-gold ${
                            done ? 'text-charcoal/55 line-through decoration-gold/60' : 'group-hover:text-sage-dark'
                          }`}
                        >
                          {task.title}
                        </button>
                        <span className="ml-auto flex shrink-0 items-center gap-2.5 text-xs text-charcoal/60">
                          {task.subtasks.length > 0 && (
                            <span className="inline-flex items-center gap-1 tabular-nums" title={t('subtasks.title')}>
                              <Icon name="listChecks" />
                              {subDone}/{task.subtasks.length}
                            </span>
                          )}
                          {task.commentCount > 0 && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              <Icon name="chatDots" />
                              <span className="sr-only">{t('comments.count', { count: task.commentCount })}</span>
                              <span aria-hidden="true">{task.commentCount}</span>
                            </span>
                          )}
                          {canManage &&
                            (confirming === task.id ? (
                              <span className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirming(null)
                                    onDelete(task)
                                  }}
                                  className="bg-red-800 px-2 py-1 text-[11px] text-white hover:bg-red-900"
                                >
                                  {t('deleteShort')}
                                </button>
                                <button type="button" onClick={() => setConfirming(null)} className="px-2 py-1 text-[11px] hover:underline">
                                  {t('keep')}
                                </button>
                              </span>
                            ) : (
                              <button
                                type="button"
                                aria-label={t('deleteNamed', { title: task.title })}
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setConfirming(task.id)
                                }}
                                className="flex size-7 items-center justify-center text-charcoal/50 opacity-0 transition group-hover:opacity-100 hover:text-red-800 focus-visible:opacity-100"
                              >
                                <Icon name="trash" />
                              </button>
                            ))}
                        </span>
                      </div>
                    </td>

                    {/* Status */}
                    <td className={cell}>
                      <label className={`relative inline-flex h-7 items-center gap-1.5 border pr-6 pl-2 text-[11px] font-medium ${STATUS_STYLE[task.status].pill}`} onClick={(e) => e.stopPropagation()}>
                        <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${done ? 'bg-ivory' : STATUS_STYLE[task.status].dot}`} />
                        <span aria-hidden="true">{optionLabel(to, 'taskStatus', task.status)}</span>
                        <Icon name="caretDown" className="pointer-events-none absolute right-1.5 text-[10px]" />
                        <select
                          aria-label={t('statusFor', { title: task.title })}
                          value={task.status}
                          onChange={(e) => onStatus(task, e.target.value as TaskStatus)}
                          className="absolute inset-0 cursor-pointer opacity-0"
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {optionLabel(to, 'taskStatus', s)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </td>

                    {/* Priority */}
                    <td className={cell}>
                      <span className="inline-flex items-center gap-2">
                        <Icon name="flag" className={PRIORITY_STYLE[task.priority].text} />
                        {optionLabel(to, 'taskPriority', task.priority)}
                      </span>
                    </td>

                    {/* Due date */}
                    <td className={cell}>
                      <span className={`inline-flex items-center gap-2 whitespace-nowrap ${overdue ? 'font-medium text-red-800' : ''}`} title={overdue ? t('overdue') : undefined}>
                        <Icon name="calendar" className={overdue ? '' : 'text-charcoal/45'} />
                        {task.dueDate ? dateLabel(task.dueDate) : <span className="text-charcoal/40">—</span>}
                        {overdue && <span className="sr-only">({t('overdue')})</span>}
                      </span>
                    </td>

                    {/* People */}
                    <td className={cell}>
                      {people.length > 0 ? (
                        <span className="flex min-w-0 items-center gap-2" title={people.map((p) => p.name).join(', ')}>
                          <span className="flex shrink-0 -space-x-2">
                            {people.slice(0, 3).map((p) => (
                              <Avatar key={p.id} person={p} size="size-6" />
                            ))}
                          </span>
                          <span className="truncate text-[13px]">
                            {people[0].name.split(' ')[0]}
                            {people.length > 1 && <span className="text-charcoal/55"> +{people.length - 1}</span>}
                          </span>
                        </span>
                      ) : (
                        <span className="text-charcoal/45">{t('unassigned')}</span>
                      )}
                    </td>

                    {/* Phase */}
                    {showPhase && (
                      <td className={cell}>
                        {task.timelinePhase ? (
                          <PhaseName info={phaseInfo(tp, to, task.timelinePhase, plan, today, intl)} className="whitespace-nowrap" />
                        ) : (
                          <span className="text-charcoal/40">—</span>
                        )}
                      </td>
                    )}

                    {/* Category */}
                    <td className={cell}>
                      {task.category ? <span className="block max-w-56 truncate">{optionLabel(to, 'taskCategory', task.category)}</span> : <span className="text-charcoal/40">—</span>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          )
        })}
      </table>
    </div>
  )
}
