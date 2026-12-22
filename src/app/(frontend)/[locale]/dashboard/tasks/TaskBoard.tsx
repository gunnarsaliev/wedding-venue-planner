'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useLocale, useTranslations } from 'next-intl'
import { useDeferredValue, useEffect, useMemo, useOptimistic, useState, useTransition } from 'react'

import { AnimatedNumber, ProgressBar } from '@/components/motion'
import { Icon } from '@/components/ui/Icon'
import { useStoredChoice } from '@/hooks/useStoredFlag'
import { btnPrimary } from '@/components/ui/styles'
import { INTL_LOCALE } from '@/i18n/locales'
import { optionLabel } from '@/i18n/options'
import { phaseInfo } from '@/i18n/phases'
import type { PhasePlan } from '@/lib/tasks/phases'
import {
  TASK_CATEGORIES,
  TASK_PRIORITIES,
  TASK_STATUSES,
  TIMELINE_PHASES,
  type TaskCategory,
  type TaskStatus,
  type TimelinePhase,
} from '@/lib/constants'
import { addDays, filterTasks, isOverdue, sortTasks, todayDay, type TaskFilters, type TaskItem, type TaskPerson, type TaskSort } from '@/lib/tasks/logic'

import { updateTaskAction } from './actions'
import { blankTask, TaskDialog, type TaskPermissions } from './TaskDialog'
import { PhaseName } from './PhaseName'
import { TaskSchedule } from './TaskSchedule'
import { AvatarStack, chipCls, DoneToggle, MenuHeading, MenuOption, Popover, PRIORITY_STYLE, STATUS_STYLE, toolBtnCls } from './task-ui'

/**
 * The task manager for one wedding: readiness, search, filters, sorting and
 * grouping, a list of tasks with quick status changes, and the task dialog.
 * Filters live in the browser; `?task=<id>` opens a task (comment links).
 */

const GROUPS = ['phase', 'status', 'timeline', 'none'] as const
type Group = (typeof GROUPS)[number]

const OPEN_STATUSES: TaskStatus[] = TASK_STATUSES.filter((s) => s !== 'done')

const DEFAULT_FILTERS: TaskFilters = { query: '', statuses: OPEN_STATUSES, priorities: [], categories: [], phases: [], assignee: '' }

type Patch = { id: number; status: TaskStatus }

export function TaskBoard({
  weddingId,
  weddingDay,
  plan,
  tasks,
  people,
  me,
  permissions,
  initialTaskId,
}: {
  weddingId: number
  /** yyyy-mm-dd or "" */
  weddingDay: string
  /** The phases' dates for this wedding (null without a wedding date). */
  plan: PhasePlan | null
  tasks: TaskItem[]
  people: TaskPerson[]
  me: TaskPerson
  permissions: TaskPermissions
  initialTaskId: number | null
}) {
  const t = useTranslations('Tasks')
  const to = useTranslations('Options')
  const tp = useTranslations('Phases')
  const locale = useLocale()
  const [filters, setFilters] = useState<TaskFilters>(DEFAULT_FILTERS)
  const [sort, setSort] = useState<TaskSort>('due')
  const [group, setGroup] = useStoredChoice<Group>('vv-tasks-group', GROUPS, 'phase')
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const query = useDeferredValue(filters.query)

  // Dialogs: details follow the task by id so they pick up refreshed data.
  const [detailsId, setDetailsId] = useState<number | null>(initialTaskId)
  const [newTask, setNewTask] = useState<{ key: number; open: boolean; defaults: Partial<TaskItem> }>({ key: 0, open: false, defaults: {} })

  const [optimistic, applyPatch] = useOptimistic(tasks, (state, patch: Patch) => state.map((task) => (task.id === patch.id ? { ...task, status: patch.status } : task)))
  const detailsTask = useMemo(() => tasks.find((task) => task.id === detailsId) ?? null, [tasks, detailsId])

  // Keep ?task=<id> in step with the open dialog, without a navigation.
  useEffect(() => {
    const url = new URL(window.location.href)
    if (detailsId) url.searchParams.set('task', String(detailsId))
    else url.searchParams.delete('task')
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url)
  }, [detailsId])

  const memberIds = useMemo(() => people.map((p) => p.id), [people])
  const personById = useMemo(() => new Map(people.map((p) => [p.id, p])), [people])
  const today = todayDay()
  const weekAhead = addDays(today, 7)

  const visible = useMemo(
    () =>
      sortTasks(
        filterTasks(optimistic, { ...filters, query }, {
          currentUserId: me.id,
          memberIds,
          searchText: (task) =>
            [
              task.title,
              task.description,
              ...task.subtasks.map((s) => s.label),
              optionLabel(to, 'taskCategory', task.category),
              optionLabel(to, 'timelinePhase', task.timelinePhase),
              ...task.assignedTo.map((id) => personById.get(id)?.name ?? ''),
            ].join(' '),
        }),
        sort,
        TIMELINE_PHASES,
      ),
    [optimistic, filters, query, sort, me.id, memberIds, personById, to],
  )

  const groups = useMemo(() => {
    if (group === 'none' || group === 'timeline') return [{ key: 'all', label: null as string | null, tasks: visible }]
    const keys: (string | null)[] = group === 'phase' ? [...TIMELINE_PHASES, null] : [...TASK_STATUSES]
    return keys
      .map((key) => ({
        key: key ?? 'none',
        label: group === 'phase' ? (key ? optionLabel(to, 'timelinePhase', key) : t('noPhase')) : optionLabel(to, 'taskStatus', key),
        tasks: visible.filter((task) => (group === 'phase' ? task.timelinePhase : task.status) === key),
      }))
      .filter((g) => g.tasks.length > 0)
  }, [group, visible, to, t])

  const stats = useMemo(() => {
    const done = optimistic.filter((task) => task.status === 'done').length
    return {
      total: optimistic.length,
      done,
      pct: optimistic.length ? Math.round((done / optimistic.length) * 100) : 0,
      overdue: optimistic.filter((task) => isOverdue(task, today)).length,
      thisWeek: optimistic.filter((task) => task.status !== 'done' && task.dueDate && task.dueDate >= today && task.dueDate <= weekAhead).length,
      mine: optimistic.filter((task) => task.status !== 'done' && task.assignedTo.includes(me.id)).length,
    }
  }, [optimistic, today, weekAhead, me.id])

  const setStatus = (task: TaskItem, status: TaskStatus) =>
    startTransition(async () => {
      applyPatch({ id: task.id, status })
      const res = await updateTaskAction(weddingId, task.id, { status })
      setError(res.ok ? null : res.error)
    })

  const toggle = <K extends 'statuses' | 'priorities' | 'categories' | 'phases'>(key: K, value: TaskFilters[K][number]) =>
    setFilters((f) => {
      const list = f[key] as string[]
      return { ...f, [key]: list.includes(value) ? list.filter((v) => v !== value) : [...list, value] }
    })

  const extraFilterCount = filters.priorities.length + filters.categories.length + filters.phases.length + (filters.assignee ? 1 : 0)
  const statusesChanged = filters.statuses.length !== OPEN_STATUSES.length || filters.statuses.some((s) => !OPEN_STATUSES.includes(s))
  const filtered = Boolean(filters.query) || extraFilterCount > 0 || statusesChanged
  const reset = () => setFilters(DEFAULT_FILTERS)

  const openNew = (defaults: Partial<TaskItem> = {}) => setNewTask((n) => ({ key: n.key + 1, open: true, defaults }))
  const dateLabel = (day: string) => new Date(`${day}T12:00:00Z`).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'short' })

  return (
    <>
      {/* Readiness */}
      <section aria-label={t('readiness')} className="mt-6 grid gap-px overflow-hidden border border-linen bg-linen sm:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="bg-paper px-5 py-4">
          <p className="text-[11px] tracking-[0.2em] text-charcoal/75 uppercase">{t('readiness')}</p>
          <p className="mt-1 font-serif text-3xl font-medium">
            <AnimatedNumber value={stats.pct} suffix="%" />{' '}
            <span className="text-base text-charcoal/75 italic">{t('doneOf', { done: stats.done, total: stats.total })}</span>
          </p>
          <ProgressBar value={stats.pct} className="mt-2 h-1.5 bg-linen" barClassName="bg-gradient-to-r from-sage to-gold" label={t('complete')} />
        </div>
        {(
          [
            ['overdue', stats.overdue, stats.overdue > 0 ? 'text-red-800' : 'text-charcoal/60'],
            ['thisWeek', stats.thisWeek, 'text-gold'],
            ['assignedToMe', stats.mine, 'text-sage'],
          ] as const
        ).map(([key, value, tone]) => (
          <div key={key} className="bg-paper px-5 py-4">
            <span className="block text-[11px] tracking-[0.2em] text-charcoal/75 uppercase">{t(`stats.${key}`)}</span>
            <span className={`mt-1 block font-serif text-3xl font-medium ${tone}`}>
              <AnimatedNumber value={value} />
            </span>
          </div>
        ))}
      </section>

      {/* Toolbar */}
      <div className="sticky top-0 z-20 -mx-4 mt-6 border-b border-linen bg-ivory/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-0 flex-1 basis-56">
            <span className="sr-only">{t('search')}</span>
            <Icon name="search" className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-charcoal/50" />
            <input
              type="search"
              value={filters.query}
              onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
              placeholder={t('search')}
              className="min-h-10 w-full border border-charcoal/20 bg-white pr-3 pl-9 text-sm placeholder:text-charcoal/50 focus:border-sage focus:ring-3 focus:ring-sage/20 focus:outline-none"
            />
          </label>

          <Popover
            label={t('filters.title')}
            button={
              <>
                <Icon name="funnel" />
                {t('filters.title')}
                {extraFilterCount > 0 && <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-sage px-1.5 text-[11px] text-ivory">{extraFilterCount}</span>}
              </>
            }
            align="end"
          >
            {() => (
              <>
                <MenuHeading>{t('fields.people')}</MenuHeading>
                {[
                  ['', t('anyone')],
                  ['me', t('filters.me')],
                  ['none', t('unassigned')],
                  ...people.filter((p) => p.id !== me.id).map((p) => [String(p.id), p.name]),
                ].map(([value, label]) => (
                  <MenuOption key={value} multi={false} selected={filters.assignee === value} onClick={() => setFilters((f) => ({ ...f, assignee: value }))}>
                    {label}
                  </MenuOption>
                ))}
                <MenuHeading>{t('fields.priority')}</MenuHeading>
                {TASK_PRIORITIES.map((p) => (
                  <MenuOption key={p} selected={filters.priorities.includes(p)} onClick={() => toggle('priorities', p)}>
                    <Icon name="flag" className={PRIORITY_STYLE[p].text} />
                    {optionLabel(to, 'taskPriority', p)}
                  </MenuOption>
                ))}
                <MenuHeading>{t('fields.phase')}</MenuHeading>
                {TIMELINE_PHASES.map((p) => (
                  <MenuOption key={p} selected={filters.phases.includes(p)} onClick={() => toggle('phases', p as TimelinePhase)}>
                    {optionLabel(to, 'timelinePhase', p)}
                  </MenuOption>
                ))}
                <MenuHeading>{t('fields.category')}</MenuHeading>
                {TASK_CATEGORIES.map((c) => (
                  <MenuOption key={c} selected={filters.categories.includes(c)} onClick={() => toggle('categories', c as TaskCategory)}>
                    {optionLabel(to, 'taskCategory', c)}
                  </MenuOption>
                ))}
              </>
            )}
          </Popover>

          <label className={`${toolBtnCls} pr-1`}>
            <Icon name="sort" />
            <span className="sr-only">{t('sort.title')}</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as TaskSort)} className="min-h-9 bg-transparent pr-1 text-sm focus:outline-none">
              {(['due', 'priority', 'phase', 'title'] as const).map((s) => (
                <option key={s} value={s}>
                  {t(`sort.${s}`)}
                </option>
              ))}
            </select>
          </label>

          <label className={`${toolBtnCls} pr-1`}>
            <Icon name="listBullets" />
            <span className="sr-only">{t('group.title')}</span>
            <select value={group} onChange={(e) => setGroup(e.target.value as Group)} className="min-h-9 bg-transparent pr-1 text-sm focus:outline-none">
              {GROUPS.map((g) => (
                <option key={g} value={g}>
                  {t(`group.${g}`)}
                </option>
              ))}
            </select>
          </label>

          {permissions.canManage && (
            <button type="button" onClick={() => openNew()} className={`${btnPrimary} ml-auto px-5 py-2.5`}>
              <Icon name="plus" />
              {t('new')}
            </button>
          )}
        </div>

        <div className="-mx-4 mt-3 flex snap-x items-center gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0" role="group" aria-label={t('filters.statuses')}>
          {TASK_STATUSES.map((s) => {
            const on = filters.statuses.includes(s)
            const count = optimistic.filter((task) => task.status === s).length
            return (
              <button key={s} type="button" aria-pressed={on} onClick={() => toggle('statuses', s)} className={`${chipCls(on)} snap-start`}>
                <span aria-hidden="true" className={`size-1.5 rounded-full ${on ? 'bg-ivory' : STATUS_STYLE[s].dot}`} />
                {optionLabel(to, 'taskStatus', s)}
                <span className={`tabular-nums ${on ? 'text-ivory/80' : 'text-charcoal/50'}`}>{count}</span>
              </button>
            )
          })}
          <span className="ml-auto text-xs whitespace-nowrap text-charcoal/70" aria-live="polite">
            {t('visibleCount', { count: visible.length, total: optimistic.length })}
          </span>
          {filtered && (
            <button type="button" onClick={reset} className="inline-flex min-h-9 shrink-0 items-center gap-1 text-xs font-medium tracking-[0.12em] text-sage uppercase hover:text-gold">
              <Icon name="x" />
              {t('filters.reset')}
            </button>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-red-800">
          {error}
        </p>
      )}

      {/* List */}
      {visible.length === 0 ? (
        <div className="mt-8 border border-dashed border-charcoal/20 px-6 py-14 text-center">
          <Icon name="listChecks" className="text-3xl text-gold" />
          <p className="mt-3 font-serif text-2xl">{filtered ? t('empty.filteredTitle') : t('empty.title')}</p>
          <p className="mt-1 text-sm text-charcoal/75">{filtered ? t('empty.filteredBody') : t('empty.body')}</p>
          {filtered ? (
            <button type="button" onClick={reset} className={`${toolBtnCls} mt-5`}>
              {t('filters.reset')}
            </button>
          ) : (
            permissions.canManage && (
              <button type="button" onClick={() => openNew()} className={`${btnPrimary} mt-5`}>
                {t('new')}
              </button>
            )
          )}
        </div>
      ) : group === 'timeline' ? (
        <TaskSchedule tasks={visible} today={today} weddingDay={weddingDay} plan={plan} personById={personById} onOpen={setDetailsId} />
      ) : (
        <div className="mt-4 space-y-8">
          {groups.map((g) => {
            const groupDone = g.tasks.filter((task) => task.status === 'done').length
            return (
              <section key={g.key} aria-label={g.label ?? t('title')}>
                {g.label && (
                  <div className="flex items-end justify-between gap-3 border-b border-gold/40 pb-2">
                    <h2 className="font-serif text-xl font-medium">
                      {group === 'phase' && g.key !== 'none' ? <PhaseName info={phaseInfo(tp, to, g.key, plan, today, INTL_LOCALE[locale])} /> : g.label} <span className="text-sm text-charcoal/60 tabular-nums">{g.tasks.length}</span>
                    </h2>
                    <div className="flex items-center gap-3">
                      {group === 'phase' && groupDone > 0 && <span className="text-xs text-charcoal/60 tabular-nums">{t('groupDone', { done: groupDone, total: g.tasks.length })}</span>}
                      {permissions.canManage && group !== 'none' && (
                        <button
                          type="button"
                          onClick={() =>
                            openNew(
                              group === 'phase'
                                ? { timelinePhase: g.key === 'none' ? null : (g.key as TimelinePhase) }
                                : { status: g.key as TaskStatus },
                            )
                          }
                          aria-label={t('newIn', { group: g.label })}
                          className="flex size-8 items-center justify-center text-charcoal/60 transition hover:text-sage"
                        >
                          <Icon name="plus" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <div className="hidden grid-cols-[1fr_9rem_6.5rem_6rem_5.5rem] gap-3 px-2 pt-3 pb-1 text-[10px] tracking-[0.2em] text-charcoal/55 uppercase md:grid" aria-hidden="true">
                  <span className="pl-9">{t('columns.task')}</span>
                  <span>{t('fields.status')}</span>
                  <span>{t('fields.priority')}</span>
                  <span>{t('fields.dueDate')}</span>
                  <span className="text-right">{t('fields.people')}</span>
                </div>

                <motion.ul layout className="divide-y divide-linen">
                  <AnimatePresence initial={false}>
                    {g.tasks.map((task) => {
                      const done = task.status === 'done'
                      const overdue = isOverdue(task, today)
                      const subDone = task.subtasks.filter((s) => s.done).length
                      const assignees = task.assignedTo.flatMap((id) => personById.get(id) ?? [])
                      return (
                        <motion.li
                          key={task.id}
                          layout="position"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0, transition: { duration: 0.15 } }}
                          onClick={() => setDetailsId(task.id)}
                          className="group grid cursor-pointer grid-cols-[1fr_auto] items-center gap-x-3 px-2 py-2 transition-colors hover:bg-white md:grid-cols-[1fr_9rem_6.5rem_6rem_5.5rem]"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <DoneToggle
                              done={done}
                              priority={task.priority}
                              label={done ? t('markNotDone', { title: task.title }) : t('markDone', { title: task.title })}
                              onToggle={() => setStatus(task, done ? 'todo' : 'done')}
                            />
                            <div className="min-w-0 py-1">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation()
                                  setDetailsId(task.id)
                                }}
                                className={`block max-w-full truncate text-left font-serif text-lg leading-snug focus-visible:outline-2 focus-visible:outline-gold ${
                                  done ? 'text-charcoal/60 line-through decoration-gold/60' : 'group-hover:text-sage-dark'
                                }`}
                              >
                                {task.title}
                              </button>
                              <p className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-charcoal/70">
                                {task.category && <span>{optionLabel(to, 'taskCategory', task.category)}</span>}
                                {task.subtasks.length > 0 && (
                                  <span className="inline-flex items-center gap-1 tabular-nums">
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
                                {/* Mobile: the columns fold into this line */}
                                <span className={`inline-flex items-center gap-1 md:hidden ${PRIORITY_STYLE[task.priority].text}`}>
                                  <Icon name="flag" />
                                  {optionLabel(to, 'taskPriority', task.priority)}
                                </span>
                                {task.dueDate && <span className={`md:hidden ${overdue ? 'font-medium text-red-800' : ''}`}>{dateLabel(task.dueDate)}</span>}
                              </p>
                            </div>
                          </div>

                          <select
                            aria-label={t('statusFor', { title: task.title })}
                            value={task.status}
                            onClick={(e) => e.stopPropagation()}
                            onChange={(e) => setStatus(task, e.target.value as TaskStatus)}
                            className={`max-w-[9rem] border px-2 py-1 text-[11px] tracking-wide uppercase ${STATUS_STYLE[task.status].pill}`}
                          >
                            {TASK_STATUSES.map((s) => (
                              <option key={s} value={s} className="bg-white text-charcoal">
                                {optionLabel(to, 'taskStatus', s)}
                              </option>
                            ))}
                          </select>

                          <span className={`hidden items-center gap-1.5 text-sm md:inline-flex ${PRIORITY_STYLE[task.priority].text}`}>
                            <Icon name="flag" />
                            <span className="text-charcoal/80">{optionLabel(to, 'taskPriority', task.priority)}</span>
                          </span>

                          <span className={`hidden text-sm md:block ${overdue ? 'font-medium text-red-800' : 'text-charcoal/75'}`} title={overdue ? t('overdue') : undefined}>
                            {task.dueDate ? dateLabel(task.dueDate) : '—'}
                            {overdue && <span className="sr-only"> ({t('overdue')})</span>}
                          </span>

                          <span className="hidden justify-end md:flex">
                            {assignees.length > 0 ? <AvatarStack people={assignees} /> : <span className="text-xs text-charcoal/50">—</span>}
                          </span>
                        </motion.li>
                      )
                    })}
                  </AnimatePresence>
                </motion.ul>
              </section>
            )
          })}
        </div>
      )}

      <TaskDialog
        key={`new-${newTask.key}`}
        creating
        weddingId={weddingId}
        plan={plan}
        task={blankTask({ assignedTo: permissions.canAssign ? [me.id] : [], ...newTask.defaults })}
        open={newTask.open}
        onClose={() => setNewTask((n) => ({ ...n, open: false }))}
        onCreated={(id) => setDetailsId(id)}
        people={people}
        me={me}
        permissions={permissions}
      />

      <TaskDialog
        weddingId={weddingId}
        plan={plan}
        task={detailsTask}
        open={detailsTask !== null}
        onClose={() => setDetailsId(null)}
        people={people}
        me={me}
        permissions={permissions}
      />
    </>
  )
}
