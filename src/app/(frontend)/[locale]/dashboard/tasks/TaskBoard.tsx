'use client'

import { useTranslations } from 'next-intl'
import { useDeferredValue, useEffect, useMemo, useOptimistic, useState, useTransition } from 'react'

import { ProgressBar } from '@/components/motion'
import { Icon } from '@/components/ui/Icon'
import { useStoredChoice } from '@/hooks/useStoredFlag'
import { btnPrimary } from '@/components/ui/styles'
import { Link } from '@/i18n/navigation'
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
import { filterTasks, sortTasks, todayDay, type TaskFilters, type TaskItem, type TaskPerson, type TaskSort } from '@/lib/tasks/logic'

import { deleteTaskAction, updateTaskAction } from './actions'
import { blankTask, TaskDialog, type TaskPermissions } from './TaskDialog'
import { TaskSchedule } from './TaskSchedule'
import { TaskList } from './TaskList'
import { MenuHeading, MenuOption, Popover, PRIORITY_STYLE, toolBtnCls } from './task-ui'

/**
 * The task manager for one wedding: readiness, search, filters, sorting and
 * grouping, the list of tasks (TaskList) or the timeline, and the task dialog.
 * Filters live in the browser; `?task=<id>` opens a task (comment links).
 */

const GROUPS = ['phase', 'status', 'timeline', 'none'] as const
type Group = (typeof GROUPS)[number]

const DEFAULT_FILTERS: TaskFilters = { query: '', statuses: [...TASK_STATUSES], priorities: [], categories: [], phases: [], assignee: '' }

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
  const tp = useTranslations('Progress')
  const [filters, setFilters] = useState<TaskFilters>(DEFAULT_FILTERS)
  const [sort, setSort] = useState<TaskSort>('due')
  const [group, setGroup] = useStoredChoice<Group>('vv-tasks-group', GROUPS, 'none')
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
    return { total: optimistic.length, done, pct: optimistic.length ? Math.round((done / optimistic.length) * 100) : 0 }
  }, [optimistic])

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
  const statusesChanged = filters.statuses.length !== TASK_STATUSES.length
  const filtered = Boolean(filters.query) || extraFilterCount > 0 || statusesChanged
  const reset = () => setFilters(DEFAULT_FILTERS)

  const openNew = (defaults: Partial<TaskItem> = {}) => setNewTask((n) => ({ key: n.key + 1, open: true, defaults }))

  const searchInput = (className: string) => (
    <label className={`relative min-w-0 flex-1 ${className}`}>
      <span className="sr-only">{t('search')}</span>
      <Icon name="search" className="pointer-events-none absolute top-1/2 left-5 -translate-y-1/2 text-lg text-charcoal/50" />
      <input
        type="search"
        value={filters.query}
        onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
        placeholder={t('search')}
        className="min-h-13 w-full rounded-full bg-mist pr-4 pl-13 text-base placeholder:text-charcoal/50 focus:ring-3 focus:ring-gold/20 focus:outline-none"
      />
    </label>
  )

  // Phones have no Timeline: it scrolls sideways, so they get the list instead
  const menu = (close: () => void, phone = false) => (
    <>
              {permissions.canManage && (
                <button
                  type="button"
                  onClick={() => {
                    close()
                    openNew()
                  }}
                  className="flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm font-medium hover:bg-mist"
                >
                  <Icon name="plus" />
                  {t('new')}
                </button>
              )}
              <MenuHeading>{t('filters.statuses')}</MenuHeading>
              {TASK_STATUSES.map((status) => (
                <MenuOption key={status} selected={filters.statuses.includes(status)} onClick={() => toggle('statuses', status)}>
                  {optionLabel(to, 'taskStatus', status)}
                </MenuOption>
              ))}
              <MenuHeading>{t('sortBy')}</MenuHeading>
              {(['due', 'priority', 'phase', 'title'] as const).map((value) => (
                <MenuOption key={value} multi={false} selected={sort === value} onClick={() => setSort(value)}>
                  {t(`sort.${value}`)}
                </MenuOption>
              ))}
              <MenuHeading>{t('group.title')}</MenuHeading>
              {GROUPS.filter((value) => !phone || value !== 'timeline').map((value) => (
                <MenuOption key={value} multi={false} selected={(phone && group === 'timeline' ? 'none' : group) === value} onClick={() => setGroup(value)}>
                  {t(`group.${value}`)}
                </MenuOption>
              ))}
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
  )

  return (
    <>
      {/* Progress */}
      <section aria-label={t('readiness')} className="rounded-3xl bg-mist p-5 lg:mt-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-4xl font-medium tabular-nums">{t('ofTotal', { done: stats.done, total: stats.total })}</p>
          <div className="flex items-center gap-2 self-center">
            <p className="text-sm text-charcoal/65">{t('tasksDone')}</p>
            {/* Phones: search, filters and the progress log live in this menu */}
            <div className="lg:hidden">
              <Popover
                label={t('more')}
                button={<Icon name="dotsVertical" />}
                buttonClassName="-mr-2 flex size-10 items-center justify-center rounded-full text-xl transition hover:bg-linen"
                align="end"
                panelClassName="w-72"
              >
                {(close) => (
                  <>
                    <div className="flex p-1">{searchInput('')}</div>
                    <Link href="/dashboard/tasks/progress" className="flex min-h-10 items-center gap-2.5 rounded-lg px-2 text-sm font-medium hover:bg-mist">
                      <Icon name="calendar" />
                      {tp('nav.progress')}
                    </Link>
                    {menu(close, true)}
                  </>
                )}
              </Popover>
            </div>
          </div>
        </div>
        <ProgressBar value={stats.pct} className="mt-4 h-3 rounded-full bg-linen" barClassName="bg-brand rounded-full" label={t('complete')} />
      </section>

      {/* Search and menu */}
      <div className="mt-4 hidden items-center gap-2 lg:flex">
        {searchInput('')}
        <Popover
          label={t('more')}
          button={<Icon name="dotsVertical" />}
          buttonClassName="flex size-13 shrink-0 items-center justify-center rounded-full bg-mist text-xl transition hover:bg-linen"
          align="end"
          panelClassName="w-64"
        >
          {menu}
        </Popover>
      </div>

      {filtered && (
        <div className="mt-3 flex items-center justify-between gap-3 px-2 text-xs text-charcoal/65">
          <span aria-live="polite">{t('visibleCount', { count: visible.length, total: optimistic.length })}</span>
          <button type="button" onClick={reset} className="inline-flex min-h-9 items-center gap-1 font-medium text-charcoal">
            <Icon name="x" />
            {t('filters.reset')}
          </button>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-4 text-sm text-red-800">
          {error}
        </p>
      )}

      {/* List */}
      {visible.length === 0 ? (
        <div className="mt-4 rounded-3xl border border-dashed border-charcoal/20 px-6 py-14 text-center">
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
        <>
          <div className="hidden lg:block">
            <TaskSchedule tasks={visible} today={today} weddingDay={weddingDay} plan={plan} personById={personById} onOpen={setDetailsId} />
          </div>
          <div className="lg:hidden">
            <TaskList
              groups={groups}
              group="none"
              today={today}
              plan={plan}
              me={me}
              personById={personById}
              canManage={permissions.canManage}
              onOpen={setDetailsId}
              onStatus={setStatus}
              onDelete={remove}
              onNew={openNew}
            />
          </div>
        </>
      ) : (
        <TaskList
          groups={groups}
          group={group}
          today={today}
          plan={plan}
          me={me}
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
