import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'

import { Reveal } from '@/components/motion'
import { Icon } from '@/components/ui/Icon'
import { eyebrowCls } from '@/components/ui/styles'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { Link, loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { optionLabel } from '@/i18n/options'
import { phaseInfo } from '@/i18n/phases'
import { TIMELINE_PHASES } from '@/lib/constants'
import { daysUntil } from '@/lib/overview'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'
import { addDays, buildProgressLog, phaseSchedule, toDay, todayDay, type ProgressRef } from '@/lib/tasks/logic'
import { loadPeople } from '@/lib/team/service'
import { phasePlan } from '@/lib/tasks/phases'
import { loadWeddingProgress } from '@/lib/tasks/service'

import { PRIORITY_STYLE } from '../task-styles'
import { TasksNav } from '../TasksNav'
import { PhaseName } from '../PhaseName'
import { PhaseSchedule } from './PhaseSchedule'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Progress')
  return { title: t('metaTitle') }
}

/** Entries of one kind shown before the rest fold away. */
const FOLD_AFTER = 5

/**
 * The checklist's progress for the active wedding: totals, a schedule of the
 * phases (project-list6), and a day-by-day log (layout after shadcnblocks
 * "timeline8") of what was done, added and discussed, headed by what's next.
 */
export default async function TaskProgressPage() {
  const [locale, t, to, tp] = await Promise.all([getLocale() as Promise<Locale>, getTranslations('Progress'), getTranslations('Options'), getTranslations('Phases')])
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/dashboard/tasks/progress'))
  const wedding = await resolveActiveWedding(user)
  if (!wedding) return localeRedirect({ href: '/dashboard', locale })

  const payload = await getPayloadClient()
  const [{ tasks, comments }, people] = await Promise.all([loadWeddingProgress(payload, user, wedding.id), loadPeople(payload, wedding)])

  const today = todayDay()
  const weddingDay = toDay(wedding.weddingDate)
  const plan = phasePlan(weddingDay, wedding.createdAt)
  const weekAgo = addDays(today, -6)
  const log = buildProgressLog(tasks, comments)
  const phases = phaseSchedule(tasks, TIMELINE_PHASES, today)
  const done = tasks.filter((task) => task.status === 'done').length
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0
  const lastWeek = log.filter((d) => d.day >= weekAgo)
  const doneThisWeek = lastWeek.reduce((n, d) => n + d.completed.length, 0)
  const addedThisWeek = lastWeek.reduce((n, d) => n + d.added.length, 0)
  const open = tasks.filter((task) => task.status !== 'done')
  const overdue = open.filter((task) => task.dueDate && task.dueDate < today).length
  // Soonest due first (the loader sorts by due date; undated last).
  const nextUp = [...open].sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999')).slice(0, 3)
  const days = daysUntil(wedding.weddingDate)

  const fmt = (day: string, opts: Intl.DateTimeFormatOptions) => new Date(`${day}T12:00:00Z`).toLocaleDateString(INTL_LOCALE[locale], { ...opts, timeZone: 'UTC' })
  const dayLabel = (day: string) =>
    day === today ? t('today') : day === addDays(today, -1) ? t('yesterday') : fmt(day, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })

  const taskLink = (ref: ProgressRef, tone: 'strong' | 'em') => (
    <Link
      href={`/dashboard/tasks?task=${ref.id}`}
      className={`underline decoration-gold/40 underline-offset-4 transition hover:text-sage-dark hover:decoration-sage ${tone === 'strong' ? 'font-semibold' : 'italic'}`}
    >
      {ref.title}
    </Link>
  )

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6 sm:pt-10">
      <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold">
        {t('back')}
      </Link>
      <Reveal immediate className="mt-2 flex flex-wrap items-end justify-between gap-4 border-b border-linen pb-6">
        <div>
          <p className={eyebrowCls}>{wedding.title}</p>
          <h1 className="mt-1 font-serif text-4xl font-medium sm:text-5xl">{t('heading')}</h1>
          <p className="mt-2 max-w-2xl text-charcoal/75">{t('intro')}</p>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          {days !== null && days >= 0 && <p className="font-serif text-2xl text-gold">{t('daysToGo', { count: days })}</p>}
          <TasksNav current="progress" />
        </div>
      </Reveal>

      {/* Totals */}
      <section aria-label={t('summary')} className="mt-6 grid gap-px overflow-hidden border border-linen bg-linen sm:grid-cols-[1.6fr_1fr_1fr_1fr]">
        <div className="bg-paper px-5 py-4">
          <p className="text-[11px] tracking-[0.2em] text-charcoal/75 uppercase">{t('readiness')}</p>
          <p className="mt-1 font-serif text-3xl font-medium">
            {pct}% <span className="text-base text-charcoal/75 italic">{t('doneOf', { done, total: tasks.length })}</span>
          </p>
          <div role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={t('readiness')} className="mt-2 h-1.5 bg-linen">
            <div className="h-full bg-gradient-to-r from-sage to-gold" style={{ width: `${pct}%` }} />
          </div>
        </div>
        {(
          [
            ['doneThisWeek', doneThisWeek, 'text-sage'],
            ['addedThisWeek', addedThisWeek, 'text-gold'],
            ['stillOpen', open.length, overdue > 0 ? 'text-red-800' : 'text-charcoal'],
          ] as const
        ).map(([key, value, tone]) => (
          <div key={key} className="bg-paper px-5 py-4">
            <span className="block text-[11px] tracking-[0.2em] text-charcoal/75 uppercase">{t(`stats.${key}`)}</span>
            <span className={`mt-1 block font-serif text-3xl font-medium ${tone}`}>{value}</span>
            {key === 'stillOpen' && overdue > 0 && <span className="text-xs text-red-800">{t('overdueCount', { count: overdue })}</span>}
          </div>
        ))}
      </section>

      {/* Schedule by phase (project-list6) */}
      {phases.length > 0 && (
        <section aria-labelledby="progress-phases" className="mt-10">
          <p className={eyebrowCls}>{t('phasesEyebrow')}</p>
          <h2 id="progress-phases" className="mt-1 font-serif text-3xl font-medium">
            {t('phasesTitle')}
          </h2>
          <PhaseSchedule
            phases={phases}
            people={people.map(({ id, name }) => ({ id, name }))}
            today={today}
            weddingDay={weddingDay}
            plan={plan}
          />
        </section>
      )}

      <div className="mt-12 max-w-4xl">
        {/* Log (timeline8 layout) */}
        <section aria-labelledby="progress-log">
          <h2 id="progress-log" className="font-serif text-3xl font-medium">
            {t('logTitle')}
          </h2>

          {tasks.length === 0 ? (
            <div className="mt-6 border border-dashed border-charcoal/20 px-6 py-14 text-center">
              <Icon name="listChecks" className="text-3xl text-gold" />
              <p className="mt-3 font-serif text-2xl">{t('emptyTitle')}</p>
              <p className="mt-1 text-sm text-charcoal/75">{t('emptyBody')}</p>
              <Link href="/dashboard/tasks" className="mt-5 inline-flex min-h-10 items-center border border-charcoal/20 bg-white px-4 text-sm hover:border-sage">
                {t('nav.checklist')}
              </Link>
            </div>
          ) : (
            <ol className="relative mt-6">
              <span aria-hidden="true" className="absolute top-3 bottom-3 left-[9px] w-px bg-gold/50" />

              {/* Next up */}
              {nextUp.length > 0 && (
                <TimelineEntry node="bg-gold" badge={<span className="font-serif text-base">{t('nextUp')}</span>} badgeCls="border-gold bg-gold/10">
                  {nextUp.map((task) => {
                    const late = Boolean(task.dueDate && task.dueDate < today)
                    return (
                      <Bullet key={task.id} dot={late ? 'bg-red-800' : 'bg-gold'}>
                        {taskLink(task, 'strong')}{' '}
                        <span className={`text-sm ${late ? 'text-red-800' : 'text-charcoal/70'}`}>
                          {task.dueDate ? t(late ? 'wasDue' : 'due', { date: fmt(task.dueDate, { day: 'numeric', month: 'short' }) }) : t('noDate')}
                        </span>{' '}
                        <Icon name="flag" className={`align-[-0.1em] text-sm ${PRIORITY_STYLE[task.priority].text}`} />
                        <span className="sr-only">{optionLabel(to, 'taskPriority', task.priority)}</span>
                      </Bullet>
                    )
                  })}
                </TimelineEntry>
              )}

              {log.map((entry) => (
                <TimelineEntry
                  key={entry.day}
                  node={entry.completed.length ? 'bg-sage' : 'bg-charcoal'}
                  badge={
                    <time dateTime={entry.day} className="font-serif text-base">
                      {dayLabel(entry.day)}
                    </time>
                  }
                  badgeCls={entry.day === today ? 'border-gold bg-gold/10' : 'border-linen bg-paper'}
                >
                  <Folded
                    items={entry.completed}
                    more={(n) => t('moreDone', { count: n })}
                    render={(ref) => (
                      <Bullet key={`c${ref.id}`} dot="bg-sage">
                        {t.rich('completed', { task: () => taskLink(ref, 'strong') })}
                        {ref.timelinePhase && (
                          <span className="text-sm text-charcoal/60">
                            {' · '}
                            <PhaseName info={phaseInfo(tp, to, ref.timelinePhase, plan, today, INTL_LOCALE[locale])} />
                          </span>
                        )}
                      </Bullet>
                    )}
                  />
                  <Folded
                    items={entry.added}
                    more={(n) => t('moreAdded', { count: n })}
                    render={(ref) => (
                      <Bullet key={`a${ref.id}`} dot="bg-charcoal/40">
                        {t.rich('added', { task: () => taskLink(ref, 'em') })}
                      </Bullet>
                    )}
                  />
                  <Folded
                    items={entry.discussed}
                    more={(n) => t('moreDiscussed', { count: n })}
                    render={(ref) => (
                      <Bullet key={`d${ref.id}`} dot="bg-gold">
                        {t.rich('discussed', { count: ref.count, task: () => taskLink(ref, 'em') })}
                      </Bullet>
                    )}
                  />
                </TimelineEntry>
              ))}
            </ol>
          )}
        </section>

      </div>
    </div>
  )
}

/** One node on the line: a dot, a date badge, and a list of bullets. */
function TimelineEntry({ node, badge, badgeCls, children }: { node: string; badge: ReactNode; badgeCls: string; children: ReactNode }) {
  return (
    <li className="relative mb-10 pl-9 last:mb-0">
      <span aria-hidden="true" className={`absolute top-2 left-0 flex size-5 items-center justify-center rounded-full ${node}`}>
        <span className="size-2.5 rounded-full bg-ivory" />
      </span>
      <p className={`inline-flex items-center gap-2 border px-3 py-1.5 text-sm ${badgeCls}`}>
        <Icon name="calendar" className="text-charcoal/60" />
        {badge}
      </p>
      <ul className="mt-4 flex flex-col gap-1.5">{children}</ul>
    </li>
  )
}

function Bullet({ dot, children }: { dot: string; children: ReactNode }) {
  return (
    <li className="flex gap-3">
      <span aria-hidden="true" className={`mt-2.5 size-2 flex-none rounded-full ${dot}`} />
      <span className="leading-relaxed">{children}</span>
    </li>
  )
}

/** The first few items, the rest behind a native disclosure. */
function Folded<T>({ items, render, more }: { items: T[]; render: (item: T) => ReactNode; more: (n: number) => string }) {
  if (items.length === 0) return null
  const shown = items.slice(0, FOLD_AFTER)
  const rest = items.slice(FOLD_AFTER)
  return (
    <>
      {shown.map(render)}
      {rest.length > 0 && (
        <li>
          <details className="group pl-5">
            <summary className="inline-flex min-h-9 cursor-pointer list-none items-center gap-1.5 text-xs font-medium tracking-[0.12em] text-sage uppercase hover:text-gold [&::-webkit-details-marker]:hidden">
              <Icon name="plus" className="transition group-open:rotate-45" />
              {more(rest.length)}
            </summary>
            <ul className="mt-1 -ml-5 flex flex-col gap-1.5">{rest.map(render)}</ul>
          </details>
        </li>
      )}
    </>
  )
}
