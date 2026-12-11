'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useLocale, useTranslations } from 'next-intl'
import { useMemo, useOptimistic, useState, useTransition } from 'react'

import { AnimatedNumber, EASE_OUT, ProgressBar } from '@/components/motion'

import { INTL_LOCALE } from '@/i18n/locales'
import { optionLabel } from '@/i18n/options'
import { TASK_CATEGORIES, TASK_STATUSES, TIMELINE_PHASES, type TaskStatus } from '@/lib/constants'
import { initials } from '@/lib/team/logic'

import { setTaskAssigneeAction, setTaskStatusAction, toggleSubtaskAction } from './actions'

export type TaskRow = {
  id: number
  title: string
  category: string | null
  timelinePhase: string | null
  status: TaskStatus
  dueDate: string | null
  assignedTo: number[]
  subtasks: { id: string; label: string; done: boolean }[]
}

type Patch =
  | { type: 'status'; id: number; status: TaskStatus }
  | { type: 'subtask'; id: number; subtaskId: string; done: boolean }
  | { type: 'assignee'; id: number; userId: number; assigned: boolean }

/** Someone on the wedding a task can be assigned to. */
export type TaskPerson = { id: number; name: string }

const STATUS_STYLE: Record<TaskStatus, string> = {
  todo: 'border-charcoal/20 text-charcoal/70',
  in_progress: 'border-gold/60 bg-gold/10 text-charcoal',
  waiting: 'border-charcoal/20 bg-linen text-charcoal/70',
  done: 'border-sage bg-sage text-ivory',
}

/** Vendors only receive tasks assigned to them; access control enforces edits server-side. */
export function TaskManager({
  tasks,
  currentUserId,
  people,
  canAssign,
}: {
  tasks: TaskRow[]
  currentUserId: number
  people: TaskPerson[]
  canAssign: boolean
}) {
  const tm = useTranslations('Tasks')
  const to = useTranslations('Options')
  const locale = useLocale()
  const statusLabel = (s: TaskStatus) => optionLabel(to, 'taskStatus', s)
  const [category, setCategory] = useState('')
  const [phase, setPhase] = useState('')
  const [status, setStatus] = useState('')
  const [mine, setMine] = useState(false)
  /** '' = anyone, 'none' = unassigned, otherwise a user id */
  const [assignee, setAssignee] = useState('')
  const [expanded, setExpanded] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const [optimistic, applyPatch] = useOptimistic(tasks, (state, patch: Patch) =>
    state.map((t) => {
      if (t.id !== patch.id) return t
      if (patch.type === 'status') return { ...t, status: patch.status }
      if (patch.type === 'assignee') {
        const others = t.assignedTo.filter((id) => id !== patch.userId)
        return { ...t, assignedTo: patch.assigned ? [...others, patch.userId] : others }
      }
      return {
        ...t,
        subtasks: t.subtasks.map((s) =>
          s.id === patch.subtaskId ? { ...s, done: patch.done } : s,
        ),
      }
    }),
  )

  const nameOf = useMemo(() => new Map(people.map((p) => [p.id, p.name])), [people])

  const done = optimistic.filter((t) => t.status === 'done').length
  const pct = optimistic.length ? Math.round((done / optimistic.length) * 100) : 0

  const filtered = useMemo(
    () =>
      optimistic.filter(
        (t) =>
          (!category || t.category === category) &&
          (!phase || t.timelinePhase === phase) &&
          (!status || t.status === status) &&
          (!mine || t.assignedTo.includes(currentUserId)) &&
          (!assignee || (assignee === 'none' ? !t.assignedTo.some((id) => nameOf.has(id)) : t.assignedTo.includes(Number(assignee)))),
      ),
    [optimistic, category, phase, status, mine, assignee, nameOf, currentUserId],
  )

  const run = (patch: Patch, fn: () => Promise<{ ok: boolean; error?: string }>) =>
    startTransition(async () => {
      applyPatch(patch)
      const res = await fn()
      setError(res.ok ? null : (res.error ?? tm('error')))
    })

  const selectCls =
    'min-h-11 shrink-0 snap-start border border-charcoal/20 bg-white px-3 py-2 text-sm focus:border-sage focus:outline-none'
  const today = new Date().toISOString()

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium tracking-[0.25em] text-sage uppercase">
            {tm('readiness')}
          </p>
          <p className="font-serif text-3xl font-medium">
            <AnimatedNumber value={pct} suffix="%" />{' '}
            <span className="text-base text-charcoal/75 italic">
              {tm('doneOf', { done, total: optimistic.length })}
            </span>
          </p>
        </div>
      </div>
      <ProgressBar
        value={pct}
        className="mt-3 h-2 bg-linen"
        barClassName="bg-gradient-to-r from-sage to-gold"
        label={tm('complete')}
      />

      <div className="-mx-5 mt-6 flex snap-x items-center gap-2 overflow-x-auto px-5 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <select
          aria-label={tm('filterCategory')}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className={selectCls}
        >
          <option value="">{tm('allCategories')}</option>
          {TASK_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {optionLabel(to, 'taskCategory', c)}
            </option>
          ))}
        </select>
        <select
          aria-label={tm('filterPhase')}
          value={phase}
          onChange={(e) => setPhase(e.target.value)}
          className={selectCls}
        >
          <option value="">{tm('allPhases')}</option>
          {TIMELINE_PHASES.map((p) => (
            <option key={p} value={p}>
              {optionLabel(to, 'timelinePhase', p)}
            </option>
          ))}
        </select>
        <select
          aria-label={tm('filterStatus')}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className={selectCls}
        >
          <option value="">{tm('anyStatus')}</option>
          {TASK_STATUSES.map((s) => (
            <option key={s} value={s}>
              {statusLabel(s)}
            </option>
          ))}
        </select>
        {canAssign && (
          <select aria-label={tm('filterAssignee')} value={assignee} onChange={(e) => setAssignee(e.target.value)} className={selectCls}>
            <option value="">{tm('anyone')}</option>
            <option value="none">{tm('unassigned')}</option>
            {people.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        )}
        <button
          type="button"
          aria-pressed={mine}
          onClick={() => setMine((m) => !m)}
          className={`min-h-11 shrink-0 snap-start border px-4 py-2 text-sm transition ${mine ? 'border-sage bg-sage text-ivory' : 'border-charcoal/20 bg-white hover:border-gold/60'}`}
        >
          {tm('myTasks')}
        </button>
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-red-800">
          {error}
        </p>
      )}

      <motion.ul layout className="mt-5 divide-y divide-linen border-y border-linen">
        {filtered.length === 0 && (
          <li className="py-8 text-center text-sm text-charcoal/75">
            {tm('noMatch')}
          </li>
        )}
        <AnimatePresence initial={false}>
          {filtered.map((t) => {
            const subDone = t.subtasks.filter((s) => s.done).length
            const overdue = t.status !== 'done' && t.dueDate && t.dueDate < today
            const open = expanded === t.id
            const assignees = t.assignedTo.flatMap((id) => (nameOf.has(id) ? [{ id, name: nameOf.get(id)! }] : []))
            return (
              <motion.li
                key={t.id}
                layout="position"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, transition: { duration: 0.15 } }}
                className="py-2"
              >
                <div className="flex items-center gap-1 sm:gap-2">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.85 }}
                    onClick={() =>
                      run(
                        { type: 'status', id: t.id, status: t.status === 'done' ? 'todo' : 'done' },
                        () => setTaskStatusAction(t.id, t.status === 'done' ? 'todo' : 'done'),
                      )
                    }
                    aria-label={
                      t.status === 'done' ? tm('markNotDone', { title: t.title }) : tm('markDone', { title: t.title })
                    }
                    className="group -ml-2.5 flex size-11 shrink-0 items-center justify-center"
                  >
                    <motion.span
                      className="flex size-[22px] items-center justify-center border"
                      animate={
                        t.status === 'done'
                          ? {
                              backgroundColor: 'var(--color-sage)',
                              borderColor: 'var(--color-sage)',
                            }
                          : {
                              backgroundColor: 'rgba(255,255,255,1)',
                              borderColor: 'rgba(35,33,32,0.35)',
                            }
                      }
                      transition={{ duration: 0.2 }}
                    >
                      <svg
                        viewBox="0 0 16 16"
                        className="size-3.5 text-ivory"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2.5}
                        aria-hidden="true"
                      >
                        <motion.path
                          d="M3 8.5l3.2 3L13 4.5"
                          initial={false}
                          animate={{ pathLength: t.status === 'done' ? 1 : 0 }}
                          transition={{ duration: 0.3, ease: EASE_OUT }}
                        />
                      </svg>
                    </motion.span>
                  </motion.button>
                  <button
                    type="button"
                    onClick={() => setExpanded(open ? null : t.id)}
                    aria-expanded={open}
                    className="min-h-11 min-w-0 flex-1 py-1 text-left"
                  >
                    <span
                      className={`block font-serif text-lg leading-snug transition-colors sm:truncate ${t.status === 'done' ? 'text-charcoal/70 line-through decoration-gold/60' : ''}`}
                    >
                      {t.title}
                    </span>
                    <span className="block truncate text-xs text-charcoal/70">
                      {[optionLabel(to, 'taskCategory', t.category), optionLabel(to, 'timelinePhase', t.timelinePhase)].filter(Boolean).join(' · ')}
                      {t.subtasks.length > 0 && ` · ${subDone}/${t.subtasks.length}`}
                      {t.dueDate && (
                        <span className={overdue ? 'text-red-800' : ''}>
                          {tm('due', {
                            date: new Date(t.dueDate).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'short' }),
                          })}
                        </span>
                      )}
                    </span>
                  </button>
                  {assignees.length > 0 && (
                    <span className="flex shrink-0 -space-x-2" title={assignees.map((p) => p.name).join(', ')}>
                      <span className="sr-only">{tm('assignedToNames', { names: assignees.map((p) => p.name).join(', ') })}</span>
                      {assignees.slice(0, 3).map((p) => (
                        <span key={p.id} aria-hidden="true" className="flex size-7 items-center justify-center rounded-full border-2 border-paper bg-sage-soft text-[10px] font-medium text-sage-dark">
                          {initials(p.name)}
                        </span>
                      ))}
                      {assignees.length > 3 && (
                        <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-full border-2 border-paper bg-linen text-[10px] font-medium">
                          +{assignees.length - 3}
                        </span>
                      )}
                    </span>
                  )}
                  <select
                    aria-label={tm('statusFor', { title: t.title })}
                    value={t.status}
                    onChange={(e) => {
                      const s = e.target.value as TaskStatus
                      run({ type: 'status', id: t.id, status: s }, () =>
                        setTaskStatusAction(t.id, s),
                      )
                    }}
                    className={`hidden shrink-0 border px-2 py-1 text-[11px] tracking-wide uppercase sm:block ${STATUS_STYLE[t.status]}`}
                  >
                    {TASK_STATUSES.map((s) => (
                      <option key={s} value={s} className="bg-white text-charcoal">
                        {statusLabel(s)}
                      </option>
                    ))}
                  </select>
                </div>
                <AnimatePresence initial={false}>
                  {open && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{
                        height: 'auto',
                        opacity: 1,
                        transition: { duration: 0.3, ease: EASE_OUT },
                      }}
                      exit={{ height: 0, opacity: 0, transition: { duration: 0.2 } }}
                      className="overflow-hidden"
                    >
                      <label className="mt-2 ml-9 flex items-center gap-3 text-sm sm:hidden">
                        <span className="text-charcoal/75">{tm('status')}</span>
                        <select
                          value={t.status}
                          onChange={(e) => {
                            const s = e.target.value as TaskStatus
                            run({ type: 'status', id: t.id, status: s }, () =>
                              setTaskStatusAction(t.id, s),
                            )
                          }}
                          className={`min-h-11 flex-1 border px-3 text-sm ${STATUS_STYLE[t.status]}`}
                        >
                          {TASK_STATUSES.map((s) => (
                            <option key={s} value={s} className="bg-white text-charcoal">
                              {statusLabel(s)}
                            </option>
                          ))}
                        </select>
                      </label>
                      {canAssign && (
                        <div role="group" aria-label={tm('assignLabel', { title: t.title })} className="mt-3 ml-9 flex flex-wrap items-center gap-2">
                          <span className="text-sm text-charcoal/75">{tm('assignedTo')}</span>
                          {people.map((p) => {
                            const on = t.assignedTo.includes(p.id)
                            return (
                              <button
                                key={p.id}
                                type="button"
                                aria-pressed={on}
                                onClick={() =>
                                  run({ type: 'assignee', id: t.id, userId: p.id, assigned: !on }, () => setTaskAssigneeAction(t.id, p.id, !on))
                                }
                                className={`min-h-11 border px-3 text-sm transition sm:min-h-9 ${on ? 'border-sage bg-sage text-ivory' : 'border-charcoal/20 bg-white hover:border-gold/60'}`}
                              >
                                {p.name}
                              </button>
                            )
                          })}
                        </div>
                      )}
                      {t.subtasks.length === 0 && (
                        <p className="mt-2 mb-2 ml-9 hidden text-sm text-charcoal/75 sm:block">
                          {tm('noSubtasks')}
                        </p>
                      )}
                      {t.subtasks.length > 0 && (
                        <ul className="mt-2 mb-2 ml-9 space-y-1">
                          {t.subtasks.map((s) => (
                            <li key={s.id}>
                              <label className="flex min-h-10 cursor-pointer items-center gap-3 text-sm">
                                <input
                                  type="checkbox"
                                  checked={s.done}
                                  onChange={(e) => {
                                    const checked = e.target.checked
                                    run(
                                      { type: 'subtask', id: t.id, subtaskId: s.id, done: checked },
                                      () => toggleSubtaskAction(t.id, s.id, checked),
                                    )
                                  }}
                                  className="size-4 accent-sage"
                                />
                                <span className={s.done ? 'text-charcoal/70 line-through' : ''}>
                                  {s.label}
                                </span>
                              </label>
                            </li>
                          ))}
                        </ul>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </motion.ul>
    </div>
  )
}
