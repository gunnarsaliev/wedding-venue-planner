'use client'

import { useTranslations } from 'next-intl'
import { useDeferredValue, useEffect, useMemo, useOptimistic, useState, useTransition } from 'react'

import { AnimatedNumber, ProgressBar } from '@/components/motion'
import { Icon } from '@/components/ui/Icon'
import { useStoredChoice } from '@/hooks/useStoredFlag'
import { btnPrimary } from '@/components/ui/styles'
import { optionLabel } from '@/i18n/options'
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

import { deleteTaskAction, updateTaskAction } from './actions'
import { blankTask, TaskDialog, type TaskPermissions } from './TaskDialog'
import { TaskSchedule } from './TaskSchedule'
import { TaskTable } from './TaskTable'
import { chipCls, MenuHeading, MenuOption, Popover, PRIORITY_STYLE, STATUS_STYLE, toolBtnCls } from './task-ui'

/**
 * The task manager for one wedding: readiness, search, filters, sorting and
 * grouping, a spreadsheet of tasks (TaskTable) or the timeline, and the task dialog.
 * Filters live in the browser; `?task=<id>` opens a task (comment links).
 */

const GROUPS = ['phase', 'status', 'timeline', 'none'] as const
type Group = (typeof GROUPS)[number]

const OPEN_STATUSES: TaskStatus[] = TASK_STATUSES.filter((s) => s !== 'done')

const DEFAULT_FILTERS: TaskFilters = { query: '', statuses: OPEN_STATUSES, priorities: [], categories: [], phases: [], assignee: '' }

type Patch = { id: number; status: TaskStatus } | { id: number; deleted: true }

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
  const [filters, setFilters] = useState<TaskFilters>(DEFAULT_FILTERS)
  const [sort, setSort] = useState<TaskSort>('due')
  const [group, setGroup] = useStoredChoice<Group>('vv-tasks-group', GROUPS, 'phase')
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const query = useDeferredValue(filters.query)

  // Dialogs: details follow the task by id so they pick up refreshed data.
  const [detailsId, setDetailsId] = useState<number | null>(initialTaskId)
  const [newTask, setNewTask] = useState<{ key: number; open: boolean; defaults: Partial<TaskItem> }>({ key: 0, open: false, defaults: {} })

  const [optimistic, applyPatch] = useOptimistic(tasks, (state, patch: Patch) =>
    'deleted' in patch ? state.filter((task) => task.id !== patch.id) : state.map((task) => (task.id === patch.id ? { ...task, status: patch.status } : task)),
  )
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

  const remove = (task: TaskItem) =>
    startTransition(async () => {
      applyPatch({ id: task.id, deleted: true })
      const res = await deleteTaskAction(weddingId, task.id)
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
        <TaskTable
          groups={groups}
          group={group}
          today={today}
          plan={plan}
          personById={personById}
          canManage={permissions.canManage}
          onOpen={setDetailsId}
          onStatus={setStatus}
          onDelete={remove}
          onNew={openNew}
        />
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
