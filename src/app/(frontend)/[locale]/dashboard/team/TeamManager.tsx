'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useId, useOptimistic, useState, useSyncExternalStore, useTransition } from 'react'

import { CopyLink } from '@/components/ui/CopyLink'
import { Icon } from '@/components/ui/Icon'
import { Modal } from '@/components/ui/Modal'
import { btnPrimary, btnSecondary, cardCls, inputCls, labelCls } from '@/components/ui/styles'
import { INTL_LOCALE } from '@/i18n/locales'
import { initials, INVITE_DAYS, TEAM_PAGE_ROLES } from '@/lib/team/logic'
import type { InviteView, TeamPerson } from '@/lib/team/service'

import { setTaskAssigneeAction } from '../actions'
import { cancelInviteAction, inviteAction, removeMemberAction, renewInviteAction } from './actions'

export type TeamTask = { id: number; title: string; done: boolean; dueDate: string | null; assignedTo: number[] }

type Dialog = { type: 'invite' } | { type: 'link'; name: string; path: string; email: string; emailed: boolean } | { type: 'tasks'; personId: number } | null

const PREVIEW_TASKS = 4
const smallBtn =
  'inline-flex min-h-11 items-center gap-1.5 border border-linen bg-white px-3 text-[11px] tracking-[0.12em] uppercase transition-colors hover:border-gold/60 disabled:opacity-50 sm:min-h-9'

export function TeamManager({
  weddingId,
  weddingTitle,
  currentUserId,
  canManage,
  people,
  invites,
  tasks,
}: {
  weddingId: number
  weddingTitle: string
  currentUserId: number
  canManage: boolean
  people: TeamPerson[]
  invites: InviteView[]
  tasks: TeamTask[]
}) {
  const t = useTranslations('Team')
  const locale = useLocale()
  const [dialog, setDialog] = useState<Dialog>(null)
  const [error, setError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const [, startAssigning] = useTransition()
  const [optimisticTasks, assign] = useOptimistic(tasks, (state, p: { taskId: number; userId: number; assigned: boolean }) =>
    state.map((task) =>
      task.id === p.taskId
        ? { ...task, assignedTo: p.assigned ? [...task.assignedTo, p.userId] : task.assignedTo.filter((id) => id !== p.userId) }
        : task,
    ),
  )

  const day = (iso: string) => new Date(iso).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'short' })
  const open = (next: Dialog) => {
    setError(null)
    setDialog(next)
  }

  const toggleTask = (taskId: number, userId: number, assigned: boolean) =>
    startAssigning(async () => {
      assign({ taskId, userId, assigned })
      const res = await setTaskAssigneeAction(taskId, userId, assigned)
      setError(res.ok ? null : res.error)
    })

  const run = <T extends object>(action: () => Promise<({ ok: true } & T) | { ok: false; error: string }>, onDone?: (res: T) => void) =>
    startTransition(async () => {
      const res = await action()
      setError(res.ok ? null : res.error)
      if (res.ok) onDone?.(res)
    })

  const roleLabel = (p: TeamPerson) =>
    p.relation !== 'team'
      ? t(`roles.${p.relation}`)
      : p.role === 'coordinator' || p.role === 'vendor' || p.role === 'agency_planner'
        ? t(`roles.${p.role}`)
        : t('roles.member')

  const person = dialog?.type === 'tasks' ? people.find((p) => p.id === dialog.personId) : undefined
  const errorNote = error && (
    <p role="alert" className="mt-4 text-sm text-red-800">
      {error}
    </p>
  )

  return (
    <>
      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <h2 className="font-serif text-2xl font-medium">{t('peopleCount', { count: people.length })}</h2>
        {canManage && (
          <button type="button" onClick={() => open({ type: 'invite' })} className={btnPrimary}>
            <Icon name="userPlus" /> {t('invite')}
          </button>
        )}
      </div>
      {!canManage && <p className="mt-2 text-sm text-charcoal/75">{t('cannotManage')}</p>}
      {!dialog && errorNote}

      <ul className="mt-5 space-y-3">
        {people.map((p) => {
          const theirs = optimisticTasks.filter((task) => task.assignedTo.includes(p.id))
          const todo = theirs.filter((task) => !task.done)
          return (
            <li key={p.id} className={`${cardCls} p-4 sm:p-5`}>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
                <span aria-hidden="true" className="flex size-11 shrink-0 items-center justify-center rounded-full bg-sage-soft text-sm font-medium text-sage-dark">
                  {initials(p.name)}
                </span>
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-serif text-xl leading-tight font-medium break-words">
                    {p.name}
                    {p.id === currentUserId && <span className="text-base text-charcoal/70 italic"> {t('you')}</span>}
                  </p>
                  <p className="mt-0.5 text-sm break-all text-charcoal/75">
                    {roleLabel(p)} · {p.email}
                  </p>
                </div>
                <p className="text-sm text-charcoal/75 tabular-nums">{t('workload', { open: todo.length, done: theirs.length - todo.length })}</p>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => open({ type: 'tasks', personId: p.id })} aria-label={t('assignTo', { name: p.name })} className={smallBtn}>
                    <Icon name="listChecks" /> {t('assignTasks')}
                  </button>
                  {canManage && p.relation === 'team' && p.id !== currentUserId && (
                    <button
                      type="button"
                      disabled={pending}
                      aria-label={t('removeName', { name: p.name })}
                      onClick={() => {
                        if (window.confirm(t('confirmRemove', { name: p.name }))) run(() => removeMemberAction({ weddingId, userId: p.id }))
                      }}
                      className={smallBtn}
                    >
                      {t('remove')}
                    </button>
                  )}
                </div>
              </div>
              {todo.length > 0 && (
                <ul className="mt-3 space-y-1 border-t border-linen pt-3 text-sm">
                  {todo.slice(0, PREVIEW_TASKS).map((task) => (
                    <li key={task.id} className="flex justify-between gap-4">
                      <span className="min-w-0 break-words">{task.title}</span>
                      {task.dueDate && <span className="shrink-0 text-charcoal/70">{day(task.dueDate)}</span>}
                    </li>
                  ))}
                  {todo.length > PREVIEW_TASKS && <li className="text-charcoal/70">{t('moreTasks', { count: todo.length - PREVIEW_TASKS })}</li>}
                </ul>
              )}
            </li>
          )
        })}
      </ul>

      {invites.length > 0 && (
        <section aria-labelledby="invites-heading" className="mt-10">
          <h2 id="invites-heading" className="font-serif text-2xl font-medium">
            {t('waiting')}
          </h2>
          <p className="mt-1 text-sm text-charcoal/75">{t('waitingHint')}</p>
          <ul className="mt-4 divide-y divide-linen border-y border-linen">
            {invites.map((i) => (
              <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
                <div className="min-w-0 flex-1 basis-48">
                  <p className="font-serif text-lg break-words">{i.name}</p>
                  <p className="text-sm break-all text-charcoal/75">
                    {t(`roles.${i.role}`)} · {i.email}
                  </p>
                </div>
                <p className={`text-sm ${i.expired ? 'text-red-800' : 'text-charcoal/75'}`}>{i.expired ? t('expired') : t('expires', { date: day(i.expiresAt) })}</p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={pending}
                    aria-label={t('newLinkFor', { name: i.name })}
                    onClick={() => run(() => renewInviteAction({ weddingId, inviteId: i.id }), ({ path, email, emailed }) => open({ type: 'link', name: i.name, path, email, emailed }))}
                    className={smallBtn}
                  >
                    {t('newLink')}
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    aria-label={t('cancelInviteFor', { name: i.name })}
                    onClick={() => {
                      if (window.confirm(t('confirmCancel', { name: i.name }))) run(() => cancelInviteAction({ weddingId, inviteId: i.id }))
                    }}
                    className={smallBtn}
                  >
                    {t('cancelInvite')}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* One dialog for both steps, so the form turns into the link in place */}
      <Modal
        open={dialog?.type === 'invite' || dialog?.type === 'link'}
        onClose={() => setDialog(null)}
        title={dialog?.type === 'link' ? t('linkTitle') : t('inviteTitle')}
        description={dialog?.type === 'link' ? t('linkIntro', { name: dialog.name, days: INVITE_DAYS }) : t('inviteIntro')}
      >
        {dialog?.type === 'link' ? (
          <>
            <p
              role="status"
              className={`mb-4 flex items-start gap-2 border px-3 py-2 text-sm ${dialog.emailed ? 'border-sage/40 bg-sage-soft/40 text-charcoal' : 'border-linen bg-ivory text-charcoal/80'}`}
            >
              <Icon name={dialog.emailed ? 'envelope' : 'info'} className={`mt-0.5 shrink-0 ${dialog.emailed ? 'text-sage' : 'text-charcoal/60'}`} />
              {dialog.emailed ? t('emailSent', { email: dialog.email }) : t('emailNotSent', { email: dialog.email })}
            </p>
            <CopyLink path={dialog.path} />
            <p className="mt-3 text-sm text-charcoal/75">{t('linkOnce')}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <ShareButton path={dialog.path} text={t('shareText', { title: weddingTitle })} />
              <button type="button" autoFocus onClick={() => setDialog(null)} className={btnSecondary}>
                {t('done')}
              </button>
            </div>
          </>
        ) : (
          <InviteForm
            pending={pending}
            onSubmit={(values) => run(() => inviteAction({ weddingId, ...values }), ({ path, email, emailed }) => open({ type: 'link', name: values.name, path, email, emailed }))}
          />
        )}
        {errorNote}
      </Modal>

      <Modal
        open={Boolean(person)}
        onClose={() => setDialog(null)}
        size="lg"
        title={person ? t('assignTo', { name: person.name }) : ''}
        description={person?.role === 'vendor' ? t('vendorSees') : undefined}
      >
        {person && <TaskPicker key={person.id} tasks={optimisticTasks} personId={person.id} people={people} day={day} onToggle={toggleTask} />}
        {errorNote}
      </Modal>
    </>
  )
}

type InviteValues = { name: string; email: string; role: (typeof TEAM_PAGE_ROLES)[number] }

function InviteForm({ pending, onSubmit }: { pending: boolean; onSubmit: (values: InviteValues) => void }) {
  const t = useTranslations('Team')
  const id = useId()
  const [values, setValues] = useState<InviteValues>({ name: '', email: '', role: 'coordinator' })
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        onSubmit(values)
      }}
      className="space-y-6"
    >
      <div>
        <label htmlFor={`${id}-name`} className={labelCls}>
          {t('name')}
        </label>
        <input id={`${id}-name`} data-autofocus required maxLength={120} autoComplete="off" value={values.name} onChange={(e) => setValues({ ...values, name: e.target.value })} className={inputCls} />
      </div>
      <div>
        <label htmlFor={`${id}-email`} className={labelCls}>
          {t('email')}
        </label>
        <input
          id={`${id}-email`}
          type="email"
          required
          autoComplete="off"
          aria-describedby={`${id}-email-hint`}
          value={values.email}
          onChange={(e) => setValues({ ...values, email: e.target.value })}
          className={inputCls}
        />
        <p id={`${id}-email-hint`} className="mt-1.5 text-xs text-charcoal/70">
          {t('emailHint')}
        </p>
      </div>
      <fieldset>
        <legend className={labelCls}>{t('role')}</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {TEAM_PAGE_ROLES.map((role) => (
            <label
              key={role}
              className={`cursor-pointer border p-4 transition has-focus-visible:outline-2 has-focus-visible:outline-gold ${values.role === role ? 'border-sage bg-sage/5 shadow-[inset_0_0_0_1px_var(--color-sage)]' : 'border-linen bg-white hover:border-gold/60'}`}
            >
              <input type="radio" name="role" value={role} checked={values.role === role} onChange={() => setValues({ ...values, role })} className="sr-only" />
              <span className="block font-serif text-lg font-medium">{t(`roles.${role}`)}</span>
              <span className="mt-1 block text-sm text-charcoal/75">{t(`roleHints.${role}`)}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <button type="submit" disabled={pending} className={btnPrimary}>
        {pending ? t('creating') : t('createLink')}
      </button>
    </form>
  )
}

const noopSubscribe = () => () => {}

/** The phone's share sheet (WhatsApp, Viber, Messages…); hidden where the browser has none. */
function ShareButton({ path, text }: { path: string; text: string }) {
  const t = useTranslations('Team')
  const supported = useSyncExternalStore(noopSubscribe, () => 'share' in navigator, () => false)
  if (!supported) return null
  return (
    <button type="button" onClick={() => void navigator.share({ text, url: `${window.location.origin}${path}` }).catch(() => {})} className={btnPrimary}>
      <Icon name="send" /> {t('share')}
    </button>
  )
}

function TaskPicker({
  tasks,
  personId,
  people,
  day,
  onToggle,
}: {
  tasks: TeamTask[]
  personId: number
  people: TeamPerson[]
  day: (iso: string) => string
  onToggle: (taskId: number, userId: number, assigned: boolean) => void
}) {
  const t = useTranslations('Team')
  const [query, setQuery] = useState('')
  const needle = query.trim().toLocaleLowerCase()
  // Open tasks first; the query already sorts by due date
  const shown = tasks.filter((task) => task.title.toLocaleLowerCase().includes(needle)).sort((a, b) => Number(a.done) - Number(b.done))
  const nameOf = new Map(people.map((p) => [p.id, p.name]))

  return (
    <>
      <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('searchTasks')} aria-label={t('searchTasks')} className={inputCls} />
      {shown.length === 0 && <p className="py-8 text-center text-sm text-charcoal/75">{tasks.length ? t('noTasksFound') : t('noTasks')}</p>}
      <ul className="mt-4 divide-y divide-linen">
        {shown.map((task) => {
          const others = task.assignedTo.filter((id) => id !== personId).flatMap((id) => nameOf.get(id) ?? [])
          return (
            <li key={task.id}>
              <label className="flex min-h-12 cursor-pointer items-center gap-3 py-2">
                <input type="checkbox" checked={task.assignedTo.includes(personId)} onChange={(e) => onToggle(task.id, personId, e.target.checked)} className="size-5 shrink-0 accent-sage" />
                <span className="min-w-0 flex-1">
                  <span className={`block break-words ${task.done ? 'text-charcoal/70 line-through' : ''}`}>{task.title}</span>
                  {others.length > 0 && <span className="block text-xs text-charcoal/70">{t('alsoAssigned', { names: others.join(', ') })}</span>}
                </span>
                {task.dueDate && <span className="shrink-0 text-xs text-charcoal/70">{day(task.dueDate)}</span>}
              </label>
            </li>
          )
        })}
      </ul>
    </>
  )
}
