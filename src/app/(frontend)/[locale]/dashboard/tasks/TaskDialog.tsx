'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useState, useTransition } from 'react'

import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { btnPrimary, btnSecondary } from '@/components/ui/styles'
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
  type TaskPriority,
  type TaskStatus,
  type TimelinePhase,
} from '@/lib/constants'
import { isOverdue, todayDay, type TaskItem, type TaskPerson } from '@/lib/tasks/logic'

import { createTaskAction, deleteTaskAction, type TaskPatch, updateTaskAction } from './actions'
import { TaskComments } from './TaskComments'
import { TaskSubtasks } from './TaskSubtasks'
import { PhaseDates } from './PhaseName'
import { DoneToggle, fieldLabelCls, PRIORITY_STYLE, STATUS_STYLE } from './task-ui'

/**
 * Task details, in two columns: title, notes, subtasks and comments on the
 * left; properties on the right. Viewing a task, every change saves at once
 * (only the edited field pulses while it saves). Creating, the same layout
 * edits a draft that "Create task" saves in one go; comments come after.
 */

export type TaskPermissions = {
  /** Change who does a task (not vendors). */
  canAssign: boolean
  /** Create and delete tasks, edit their properties (not vendors). */
  canManage: boolean
}

type Field = keyof TaskItem

export function blankTask(defaults: Partial<TaskItem> = {}): TaskItem {
  return {
    id: 0,
    title: '',
    description: '',
    status: 'todo',
    priority: 'medium',
    category: null,
    timelinePhase: null,
    dueDate: '',
    assignedTo: [],
    subtasks: [],
    commentCount: 0,
    addedOn: '',
    doneOn: '',
    ...defaults,
  }
}

export function TaskDialog({
  weddingId,
  plan = null,
  task,
  open,
  onClose,
  people,
  me,
  permissions,
  creating = false,
  onCreated,
}: {
  weddingId: number
  /** The phases' dates for this wedding (shown next to their names). */
  plan?: PhasePlan | null
  /** The task to show, or the draft's starting values when creating. */
  task: TaskItem | null
  open: boolean
  onClose: () => void
  people: TaskPerson[]
  me: TaskPerson
  permissions: TaskPermissions
  creating?: boolean
  onCreated?: (id: number) => void
}) {
  const t = useTranslations('Tasks')
  const [local, setLocal] = useState<TaskItem | null>(task)
  const [saving, setSaving] = useState<Partial<Record<Field, number>>>({})
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [, startTransition] = useTransition()

  // Follow the selected task and fresh server data.
  const [syncedFrom, setSyncedFrom] = useState(task)
  if (!creating && task !== syncedFrom) {
    setSyncedFrom(task)
    if (task) setLocal(task)
  }

  if (!local) return null

  const mark = (fields: Field[], delta: 1 | -1) =>
    setSaving((current) => {
      const next = { ...current }
      for (const f of fields) {
        const n = (next[f] ?? 0) + delta
        if (n > 0) next[f] = n
        else delete next[f]
      }
      return next
    })
  const isSaving = (field: Field) => Boolean(saving[field])

  const save = (patch: TaskPatch, optimistic: Partial<TaskItem>) => {
    setLocal((current) => (current ? { ...current, ...optimistic } : current))
    setError(null)
    if (creating) return
    const fields = Object.keys(optimistic) as Field[]
    mark(fields, 1)
    startTransition(async () => {
      try {
        const res = await updateTaskAction(weddingId, local.id, patch)
        if (!res.ok) {
          setError(res.error)
          if (task) setLocal(task)
        } else if (patch.subtasks) {
          // The checklist may have moved the task along.
          setLocal((current) => (current ? { ...current, status: res.data.status } : current))
        }
      } finally {
        mark(fields, -1)
      }
    })
  }

  const create = async () => {
    if (!local.title.trim()) {
      setError(t('errors.title'))
      return
    }
    setSubmitting(true)
    const res = await createTaskAction(weddingId, {
      title: local.title,
      description: local.description,
      status: local.status,
      priority: local.priority,
      category: local.category,
      timelinePhase: local.timelinePhase,
      dueDate: local.dueDate,
      assignedTo: local.assignedTo,
      subtasks: local.subtasks,
    })
    setSubmitting(false)
    if (!res.ok) {
      setError(res.error)
      return
    }
    onCreated?.(res.data.id)
    onClose()
  }

  const remove = async () => {
    if (!window.confirm(t('deleteConfirm', { title: local.title }))) return
    const res = await deleteTaskAction(weddingId, local.id)
    if (!res.ok) setError(res.error)
    else onClose()
  }

  const done = local.status === 'done'

  return (
    <Modal open={open} onClose={onClose} size="xl" bare fullScreenOnPhones title={creating ? t('dialog.newTitle') : local.title || t('dialog.untitled')}>
      {/* Header */}
      <div className="flex min-h-14 shrink-0 items-center justify-between gap-2 border-b border-linen pr-3 pl-6 sm:pl-7">
        <p className="min-w-0 truncate text-[11px] font-medium tracking-[0.25em] text-sage uppercase">
          {creating ? t('dialog.newTitle') : t('dialog.eyebrow', { id: local.id })}
        </p>
        <div className="flex items-center gap-1">
          {!creating && permissions.canManage && (
            <button type="button" onClick={remove} aria-label={t('delete')} title={t('delete')} className="flex size-10 items-center justify-center text-charcoal/60 transition hover:text-red-800">
              <Icon name="trash" className="text-lg" />
            </button>
          )}
          <button type="button" onClick={onClose} aria-label={t('dialog.close')} className="flex size-10 items-center justify-center text-2xl leading-none text-charcoal/70 transition hover:rotate-90 hover:text-charcoal">
            ×
          </button>
        </div>
      </div>

      {/* Two columns */}
      <div className="grid min-h-0 flex-1 grid-cols-1 content-start overflow-y-auto md:grid-cols-8 md:content-stretch">
        {/* On phones the two columns interleave: title, then the options, then the rest */}
        <div className="contents md:col-span-5 md:flex md:flex-col md:gap-6 md:px-7 md:py-6">
          <div className="order-1 px-6 py-6 sm:px-7 md:p-0">
          <TitleAndNotes
            key={local.id}
            task={local}
            creating={creating}
            readOnly={!permissions.canManage}
            done={done}
            isSaving={isSaving}
            onToggleDone={() => save({ status: done ? 'todo' : 'done' }, { status: done ? 'todo' : 'done' })}
            onSave={save}
          />
          </div>
          <div className="order-3 flex flex-col gap-6 px-6 py-6 sm:px-7 md:p-0">
          <TaskSubtasks subtasks={local.subtasks} readOnly={!permissions.canManage} busy={isSaving('subtasks')} onChange={(subtasks) => save({ subtasks }, { subtasks })} />
          {creating ? (
            <p className="border-t border-linen pt-4 text-xs text-charcoal/70">{t('dialog.commentsAfterCreate')}</p>
          ) : (
            <TaskComments
              weddingId={weddingId}
              taskId={local.id}
              me={me}
              people={people}
            />
          )}
          </div>
        </div>

        <Properties task={local} plan={plan} people={people} permissions={permissions} isSaving={isSaving} onSave={save} />
      </div>

      {(error || creating) && (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-3 border-t border-linen px-6 py-4 sm:px-7">
          {error && (
            <p role="alert" className="mr-auto text-sm text-red-800">
              {error}
            </p>
          )}
          {creating && (
            <>
              <button type="button" onClick={onClose} className={`${btnSecondary} px-5 py-3`}>
                {t('dialog.cancel')}
              </button>
              <button type="button" onClick={create} disabled={submitting} className={`${btnPrimary} px-5 py-3`}>
                {submitting ? t('dialog.creating') : t('dialog.create')}
              </button>
            </>
          )}
        </div>
      )}
    </Modal>
  )
}

/* ------------------------------------------------------------------ */
/* Left column: title and notes                                        */
/* ------------------------------------------------------------------ */

function TitleAndNotes({
  task,
  creating,
  readOnly,
  done,
  isSaving,
  onToggleDone,
  onSave,
}: {
  task: TaskItem
  creating: boolean
  readOnly: boolean
  done: boolean
  isSaving: (field: Field) => boolean
  onToggleDone: () => void
  onSave: (patch: TaskPatch, optimistic: Partial<TaskItem>) => void
}) {
  const t = useTranslations('Tasks')
  const [title, setTitle] = useState(task.title)
  const [notes, setNotes] = useState(task.description)

  // Pick up saved values from the server.
  const [synced, setSynced] = useState({ title: task.title, description: task.description })
  if (synced.title !== task.title || synced.description !== task.description) {
    setSynced({ title: task.title, description: task.description })
    if (synced.title !== task.title) setTitle(task.title)
    if (synced.description !== task.description) setNotes(task.description)
  }

  const commitTitle = () => {
    const value = title.trim()
    if (!value && !creating) setTitle(task.title)
    else if (value !== task.title) onSave({ title: value }, { title: value })
  }
  const commitNotes = () => {
    const value = notes.trim()
    if (value !== task.description) onSave({ description: value }, { description: value })
  }

  return (
    <div>
      <div className="flex items-start gap-3">
        <span className="mt-1.5">
          <DoneToggle
            done={done}
            priority={task.priority}
            size="lg"
            busy={isSaving('status')}
            label={done ? t('markNotDone', { title: task.title }) : t('markDone', { title: task.title })}
            onToggle={onToggleDone}
          />
        </span>
        <textarea
          rows={1}
          value={title}
          readOnly={readOnly}
          autoFocus={creating}
          onChange={(e) => setTitle(e.target.value.replace(/\n/g, ' '))}
          onBlur={commitTitle}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              e.currentTarget.blur()
            }
            if (e.key === 'Escape' && title !== task.title) {
              e.stopPropagation()
              setTitle(task.title)
            }
          }}
          maxLength={160}
          aria-label={t('fields.title')}
          placeholder={t('dialog.titlePlaceholder')}
          aria-busy={isSaving('title') || undefined}
          className={`field-sizing-content min-w-0 flex-1 resize-none bg-transparent font-serif text-3xl leading-tight font-medium placeholder:text-charcoal/35 focus:outline-none ${
            done ? 'text-charcoal/60 line-through decoration-gold/60' : ''
          } ${isSaving('title') ? 'animate-pulse' : ''}`}
        />
      </div>
      <textarea
        value={notes}
        readOnly={readOnly}
        onChange={(e) => setNotes(e.target.value)}
        onBlur={commitNotes}
        maxLength={5000}
        aria-label={t('fields.notes')}
        placeholder={t('dialog.notesPlaceholder')}
        aria-busy={isSaving('description') || undefined}
        className={`field-sizing-content mt-3 min-h-20 w-full resize-none border-l-2 border-linen bg-transparent py-1 pl-4 text-[15px] leading-relaxed placeholder:text-charcoal/45 focus:border-gold focus:outline-none ${
          isSaving('description') ? 'animate-pulse text-charcoal/60' : ''
        }`}
      />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Right column: properties                                            */
/* ------------------------------------------------------------------ */

const selectCls =
  'mt-1.5 block min-h-11 w-full rounded-xl border border-charcoal/20 bg-white px-3 text-sm transition focus:border-sage focus:ring-3 focus:ring-sage/20 focus:outline-none disabled:bg-linen/50 disabled:text-charcoal/60'

function Properties({
  task,
  plan,
  people,
  permissions,
  isSaving,
  onSave,
}: {
  task: TaskItem
  plan: PhasePlan | null
  people: TaskPerson[]
  permissions: TaskPermissions
  isSaving: (field: Field) => boolean
  onSave: (patch: TaskPatch, optimistic: Partial<TaskItem>) => void
}) {
  const t = useTranslations('Tasks')
  const to = useTranslations('Options')
  const tp = useTranslations('Phases')
  const locale = useLocale()
  const today = todayDay()
  const overdue = isOverdue(task, today)
  const pulse = (field: Field) => (isSaving(field) ? 'animate-pulse' : '')
  const memberIds = new Set(people.map((p) => p.id))
  // People who have left the wedding but are still on the task stay visible.
  const formerCount = task.assignedTo.filter((id) => !memberIds.has(id)).length

  return (
    <div className="order-2 space-y-5 border-y border-linen bg-ivory/70 px-6 py-6 sm:px-7 md:col-span-3 md:border-y-0 md:border-l">
      <label className="block">
        <span className={fieldLabelCls}>{t('fields.status')}</span>
        <span className={`relative mt-1.5 flex items-center ${pulse('status')}`}>
          <span aria-hidden="true" className={`pointer-events-none absolute left-3 size-2 rounded-full ${STATUS_STYLE[task.status].dot}`} />
          <select
            value={task.status}
            onChange={(e) => onSave({ status: e.target.value as TaskStatus }, { status: e.target.value as TaskStatus })}
            className={`${selectCls} mt-0 pl-8`}
          >
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {optionLabel(to, 'taskStatus', s)}
              </option>
            ))}
          </select>
        </span>
      </label>

      <label className="block">
        <span className={fieldLabelCls}>{t('fields.priority')}</span>
        <span className={`relative mt-1.5 flex items-center ${pulse('priority')}`}>
          <Icon name="flag" className={`pointer-events-none absolute left-3 text-sm ${PRIORITY_STYLE[task.priority].text}`} />
          <select
            value={task.priority}
            disabled={!permissions.canManage}
            onChange={(e) => onSave({ priority: e.target.value as TaskPriority }, { priority: e.target.value as TaskPriority })}
            className={`${selectCls} mt-0 pl-8`}
          >
            {TASK_PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {optionLabel(to, 'taskPriority', p)}
              </option>
            ))}
          </select>
        </span>
      </label>

      <label className="block">
        <span className={fieldLabelCls}>{t('fields.dueDate')}</span>
        <input
          type="date"
          value={task.dueDate}
          disabled={!permissions.canManage}
          onChange={(e) => {
            const value = e.target.value
            if (value === '' || /^\d{4}-\d{2}-\d{2}$/.test(value)) onSave({ dueDate: value }, { dueDate: value })
          }}
          className={`${selectCls} ${pulse('dueDate')} ${overdue ? 'border-red-800/50 text-red-800' : ''}`}
        />
        {task.dueDate && (
          <span className={`mt-1 block text-xs ${overdue ? 'font-medium text-red-800' : 'text-charcoal/70'}`}>
            {overdue
              ? t('overdueSince', { date: new Date(`${task.dueDate}T12:00:00Z`).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long' }) })
              : new Date(`${task.dueDate}T12:00:00Z`).toLocaleDateString(INTL_LOCALE[locale], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
          </span>
        )}
      </label>

      <fieldset className={pulse('assignedTo')}>
        <legend className={fieldLabelCls}>{t('fields.people')}</legend>
        {permissions.canAssign ? (
          <div className="mt-2 flex flex-wrap gap-2">
            {people.map((p) => {
              const on = task.assignedTo.includes(p.id)
              return (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    const next = on ? task.assignedTo.filter((id) => id !== p.id) : [...task.assignedTo, p.id]
                    onSave({ assignedTo: next }, { assignedTo: next })
                  }}
                  className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm transition ${
                    on ? 'border-sage bg-sage text-ivory' : 'border-charcoal/20 bg-white hover:border-gold/60'
                  }`}
                >
                  {on && <Icon name="check" className="text-xs" />}
                  {p.name}
                </button>
              )
            })}
            {people.length === 0 && <p className="text-sm text-charcoal/70 italic">{t('noPeople')}</p>}
          </div>
        ) : (
          <p className="mt-2 text-sm">
            {people
              .filter((p) => task.assignedTo.includes(p.id))
              .map((p) => p.name)
              .join(', ') || t('unassigned')}
          </p>
        )}
        {formerCount > 0 && <p className="mt-2 text-xs text-charcoal/60">{t('formerAssignees', { count: formerCount })}</p>}
      </fieldset>

      <label className="block">
        <span className={fieldLabelCls}>{t('fields.category')}</span>
        <select
          value={task.category ?? ''}
          disabled={!permissions.canManage}
          onChange={(e) => {
            const value = (e.target.value || null) as TaskCategory | null
            onSave({ category: value }, { category: value })
          }}
          className={`${selectCls} ${pulse('category')}`}
        >
          <option value="">{t('none')}</option>
          {TASK_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {optionLabel(to, 'taskCategory', c)}
            </option>
          ))}
        </select>
      </label>

      <label className="block">
        <span className={`${fieldLabelCls} flex items-center gap-1`}>
          {t('fields.phase')}
          {task.timelinePhase && <PhaseDates info={phaseInfo(tp, to, task.timelinePhase, plan, today, INTL_LOCALE[locale])} />}
        </span>
        <select
          value={task.timelinePhase ?? ''}
          disabled={!permissions.canManage}
          onChange={(e) => {
            const value = (e.target.value || null) as TimelinePhase | null
            onSave({ timelinePhase: value }, { timelinePhase: value })
          }}
          className={`${selectCls} ${pulse('timelinePhase')}`}
        >
          <option value="">{t('none')}</option>
          {TIMELINE_PHASES.map((p) => (
            <option key={p} value={p}>
              {optionLabel(to, 'timelinePhase', p)}
            </option>
          ))}
        </select>
      </label>
    </div>
  )
}
