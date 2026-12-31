import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import NextLink from 'next/link'
import type { Payload } from 'payload'
import { Suspense } from 'react'

import { AnimatedNumber, ProgressBar, Reveal, Stagger, StaggerItem } from '@/components/motion'
import { CopyLink } from '@/components/ui/CopyLink'
import { WorkspaceSkeleton } from '@/components/ui/Skeleton'
import { PageShell } from '@/components/ui/Hero'
import { RepliesCard } from '@/components/ui/RepliesCard'
import { btnPrimary, btnSecondary, cardCls, eyebrowCls } from '@/components/ui/styles'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { getPathname, Link, loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { optionLabel } from '@/i18n/options'
import { formatMoney } from '@/lib/finance'
import { daysUntil, summarizeGuests } from '@/lib/overview'
import { relIds } from '@/lib/relation'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'
import { loadPeople } from '@/lib/team/service'
import { isOverdue, toDay, todayDay } from '@/lib/tasks/logic'
import type { User, Wedding } from '@/payload-types'

import { FinancialOverview } from './FinancialOverview'
import { TimelineEditor } from './TimelineEditor'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Dashboard')
  return { title: t('metaTitle') }
}

/** Runs a query as the user; collections they can't access yield an empty list. */
async function scoped<T>(fn: () => Promise<{ docs: T[] }>): Promise<T[]> {
  try {
    return (await fn()).docs
  } catch {
    return []
  }
}

/**
 * Every workspace collection in parallel, each selecting only the fields the
 * dashboard renders (smaller SQL result sets and less JSON to serialize).
 * `pagination: false` skips Payload's separate COUNT query.
 */
async function loadWorkspace(payload: Payload, user: User, weddingId: number) {
  const base = { where: { wedding: { equals: weddingId } }, user, overrideAccess: false, depth: 0, pagination: false } as const
  const [tasks, budget, venues, guests, timeline] = await Promise.all([
    scoped(() =>
      payload.find({
        collection: 'tasks',
        ...base,
        sort: 'dueDate',
        limit: 2000,
        select: { title: true, timelinePhase: true, status: true, priority: true, dueDate: true, assignedTo: true, subtasks: true },
      }),
    ),
    scoped(() => payload.find({ collection: 'budget-items', ...base, limit: 2000 })),
    scoped(() =>
      payload.find({
        collection: 'locations',
        ...base,
        sort: '-updatedAt',
        limit: 200,
        select: {
          name: true,
          venueType: true,
          city: true,
          status: true,
          rating: true,
          minGuests: true,
          maxGuests: true,
          pricePerPerson: true,
          hasCakeCuttingFee: true,
          cakeCuttingFeeDetails: true,
          outsideAlcoholAllowed: true,
          corkageFeePerBottle: true,
          hasOutdoorCeremonySpace: true,
          outdoorCeremonyCost: true,
          checkInTime: true,
          hasGuestAccommodationDiscount: true,
          accommodationDiscountDetails: true,
        },
      }),
    ),
    scoped(() =>
      payload.find({
        collection: 'guests',
        ...base,
        limit: 5000,
        select: { rsvpStatus: true, dietaryRestrictions: true, needsAccommodation: true },
      }),
    ),
    scoped(() =>
      payload.find({
        collection: 'wedding-timeline',
        ...base,
        sort: 'timeSlot',
        limit: 100,
        select: { timeSlot: true, title: true, locationArea: true, audience: true, notes: true },
      }),
    ),
  ])
  return { tasks, budget, venues, guests, timeline }
}

export default async function DashboardPage() {
  const [locale, t] = await Promise.all([getLocale() as Promise<Locale>, getTranslations('Dashboard')])
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/dashboard'))

  const payload = await getPayloadClient()
  const isAgency = user.role === 'agency_planner' || user.role === 'super_admin'
  const active = await resolveActiveWedding(user)

  if (user.role === 'couple' && (!active || !active.onboardingCompleted)) localeRedirect({ href: '/onboarding', locale })

  return (
    <>
      {active ? (
        // The page shell renders first; the workspace streams in
        <Suspense key={active.id} fallback={<WorkspaceSkeleton />}>
          <Workspace payload={payload} user={user} wedding={active} />
        </Suspense>
      ) : (
        <div className={`${cardCls} mx-4 my-10 px-6 py-10 text-center text-charcoal/75 sm:mx-auto sm:max-w-3xl`}>
          <p>{t(isAgency ? 'noClientWeddings' : 'notAdded')}</p>
          {isAgency && (
            <Link href="/onboarding?newClient=true" className={`${btnPrimary} mt-6`}>
              {t('newClientWedding')}
            </Link>
          )}
        </div>
      )}
    </>
  )
}

async function Workspace({ payload, user, wedding }: { payload: Payload; user: User; wedding: Wedding }) {
  const [{ tasks, budget, venues, guests, timeline }, people] = await Promise.all([loadWorkspace(payload, user, wedding.id), loadPeople(payload, wedding)])
  const [t, tOpt, locale] = await Promise.all([getTranslations('Dashboard'), getTranslations('Options'), getLocale() as Promise<Locale>])
  const currency = wedding.currency || 'EUR'
  const money = (n: number) => formatMoney(n, currency, INTL_LOCALE[locale])
  const guestStats = summarizeGuests(guests)
  const days = daysUntil(wedding.weddingDate)
  const canSeeBudget = user.role !== 'vendor'

  // Checklist summary: readiness and what's next (the full manager is /dashboard/tasks)
  const today = todayDay()
  const taskDone = tasks.filter((task) => task.status === 'done').length
  const taskPct = tasks.length ? Math.round((taskDone / tasks.length) * 100) : 0
  const openTasks = tasks
    .filter((task) => task.status !== 'done')
    .map((task) => ({ ...task, day: toDay(task.dueDate) }))
    .sort((a, b) => (a.day && b.day ? a.day.localeCompare(b.day) : a.day ? -1 : b.day ? 1 : 0))
  const overdueCount = openTasks.filter((task) => isOverdue({ status: task.status ?? 'todo', dueDate: task.day }, today)).length
  const mineCount = openTasks.filter((task) => relIds(task.assignedTo).includes(user.id)).length
  const nextUp = openTasks.slice(0, 5)
  const nameOf = new Map(people.map((p) => [p.id, p.name]))

  const dietary = guests
    .filter((g) => g.rsvpStatus !== 'Declined' && g.dietaryRestrictions?.trim())
    .reduce<Record<string, number>>((acc, g) => {
      const key = g.dietaryRestrictions!.trim().toLowerCase()
      acc[key] = (acc[key] ?? 0) + 1
      return acc
    }, {})

  return (
    <PageShell
      person={{ name: user.name, city: wedding.city }}
      title={wedding.title}
      subtitle={
        [
          wedding.weddingDate && new Date(wedding.weddingDate).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric' }),
          wedding.estimatedGuests ? t('guestsApprox', { count: wedding.estimatedGuests }) : null,
        ]
          .filter(Boolean)
          .join(' · ') || t('addDateCity')
      }
      actions={
        days !== null && (
          <p className="sm:text-right">
            <span className="block font-display text-5xl leading-none text-amber sm:text-6xl">
              <AnimatedNumber value={Math.max(days, 0)} />
            </span>
            <span className="text-sm text-white/80">{days >= 0 ? t('daysToGo') : t('daysCongrats')}</span>
          </p>
        )
      }
    >
      {canSeeBudget && (
        <Link href="/dashboard/guests" className="block">
          <RepliesCard yes={guestStats.attending} waiting={guestStats.pending} declined={guestStats.declined} total={guests.length} />
        </Link>
      )}

      {!wedding.onboardingCompleted && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-gold/40 bg-gold/5 px-6 py-4">
          <p className="font-serif text-lg">{t('notSetUp')}</p>
          <Link href="/onboarding" className={btnPrimary}>
            {t('finishSetup')}
          </Link>
        </div>
      )}

      {canSeeBudget && <FinancialOverview wedding={wedding} budget={budget} className="mt-8 sm:mt-10" />}

      {/* Venues */}
      <Reveal as="section" aria-labelledby="venues-heading" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={eyebrowCls}>{t('venueShortlist')}</p>
            <h3 id="venues-heading" className="mt-1 font-serif text-3xl font-medium">
              {t('compareVenues')}
            </h3>
          </div>
          <div className="w-full max-w-md">
            <p className="mb-1.5 text-xs text-charcoal/70">{t('sendQuestionnaire')}</p>
            <CopyLink path={getPathname({ href: `/submit-venue/${wedding.slug}`, locale })} />
          </div>
        </div>
        {venues.length === 0 ? (
          <p className={`${cardCls} mt-6 px-6 py-10 text-center text-charcoal/75`}>
            {t('noVenues')}
          </p>
        ) : (
          <Stagger as="ul" className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {venues.map((v) => (
              <StaggerItem as="li" key={v.id} className={`${cardCls} card-lift flex flex-col p-6`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] tracking-[0.2em] text-sage uppercase">
                      {optionLabel(tOpt, 'venueType', v.venueType)} · {v.city}
                    </p>
                    <h4 className="mt-1 truncate font-serif text-2xl font-medium">{v.name}</h4>
                  </div>
                  <span className={`shrink-0 px-2 py-0.5 text-[11px] tracking-[0.15em] uppercase ${v.status === 'Booked' ? 'bg-gold text-paper' : v.status === 'Rejected' ? 'bg-linen text-charcoal/70' : 'border border-sage/40 text-sage'}`}>
                    {optionLabel(tOpt, 'venueStatus', v.status)}
                  </span>
                </div>
                {v.rating ? <p className="mt-1 text-gold" aria-label={t('rated', { rating: v.rating })}>{'★'.repeat(v.rating)}<span className="text-charcoal/20">{'★'.repeat(5 - v.rating)}</span></p> : null}
                <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                  <Policy unknown={t('policy.unknown')} label={t('policy.capacity')} value={v.minGuests || v.maxGuests ? t('policy.capacityValue', { min: v.minGuests ?? '?', max: v.maxGuests ?? '?' }) : null} />
                  <Policy unknown={t('policy.unknown')} label={t('policy.perPerson')} value={v.pricePerPerson != null ? money(v.pricePerPerson) : null} />
                  <Policy unknown={t('policy.unknown')} label={t('policy.cakeCutting')} value={v.hasCakeCuttingFee ? v.cakeCuttingFeeDetails || t('policy.feeApplies') : v.hasCakeCuttingFee === false ? t('policy.noFee') : null} />
                  <Policy unknown={t('policy.unknown')} label={t('policy.corkage')} value={v.outsideAlcoholAllowed ? v.corkageFeePerBottle || t('policy.allowed') : t('policy.notAllowed')} />
                  <Policy unknown={t('policy.unknown')} label={t('policy.outdoorCeremony')} value={v.hasOutdoorCeremonySpace ? v.outdoorCeremonyCost || t('policy.available') : t('policy.notAvailable')} />
                  <Policy unknown={t('policy.unknown')} label={t('policy.checkIn')} value={v.checkInTime} />
                  <Policy unknown={t('policy.unknown')} label={t('policy.roomDiscount')} value={v.hasGuestAccommodationDiscount ? v.accommodationDiscountDetails || t('policy.yes') : t('policy.no')} />
                </dl>
                <NextLink href={`/admin/collections/locations/${v.id}`} className="mt-auto pt-5 text-[11px] tracking-[0.15em] text-sage uppercase hover:text-gold">
                  {t('openDetails')}
                </NextLink>
              </StaggerItem>
            ))}
          </Stagger>
        )}
      </Reveal>

      {/* Tasks */}
      <Reveal as="section" aria-labelledby="tasks-heading" className={`${cardCls} mt-8 p-5 sm:mt-10 sm:p-8`}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className={eyebrowCls}>{t('taskManager')}</p>
            <h3 id="tasks-heading" className="mt-1 font-serif text-3xl font-medium">
              {t('yourChecklist')}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-x-5">
            {user.role !== 'vendor' && (
              <Link href="/dashboard/team" className="min-h-11 content-center text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold">
                {t('manageTeam')}
              </Link>
            )}
            <Link href="/dashboard/tasks" className={`${btnSecondary} px-4 py-2.5`}>
              {t('openChecklist')}
            </Link>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1.5fr]">
          <div>
            <p className="font-serif text-4xl font-medium">
              <AnimatedNumber value={taskPct} suffix="%" />{' '}
              <span className="text-base text-charcoal/75 italic">{t('tasksDoneOf', { done: taskDone, total: tasks.length })}</span>
            </p>
            <ProgressBar value={taskPct} className="mt-3 h-2 bg-linen" barClassName="bg-gradient-to-r from-sage to-gold" label={t('tasksComplete')} />
            <dl className="mt-5 grid grid-cols-3 gap-px overflow-hidden border border-linen bg-linen text-center">
              {(
                [
                  [t('tasksOpen'), openTasks.length, 'text-charcoal'],
                  [t('tasksOverdue'), overdueCount, overdueCount > 0 ? 'text-red-800' : 'text-charcoal/60'],
                  [t('tasksMine'), mineCount, 'text-sage'],
                ] as const
              ).map(([label, n, tone]) => (
                <div key={label} className="bg-paper py-3">
                  <dd className={`font-serif text-2xl font-medium ${tone}`}>
                    <AnimatedNumber value={n} />
                  </dd>
                  <dt className="text-[10px] tracking-[0.2em] text-charcoal/70 uppercase">{label}</dt>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <h4 className="text-xs font-medium tracking-[0.15em] uppercase">{t('nextUp')}</h4>
            {nextUp.length === 0 ? (
              <p className="mt-4 text-sm text-charcoal/75">{tasks.length ? t('allTasksDone') : t('noTasksYet')}</p>
            ) : (
              <ul className="mt-2 divide-y divide-linen">
                {nextUp.map((task) => {
                  const overdue = isOverdue({ status: task.status ?? 'todo', dueDate: task.day }, today)
                  const subDone = (task.subtasks ?? []).filter((s) => s.done).length
                  const who = relIds(task.assignedTo).flatMap((id) => nameOf.get(id) ?? [])
                  return (
                    <li key={task.id}>
                      <Link href={`/dashboard/tasks?task=${task.id}`} className="group flex min-h-12 items-center justify-between gap-3 py-2">
                        <span className="min-w-0">
                          <span className="block truncate font-serif text-lg group-hover:text-sage-dark">{task.title}</span>
                          <span className="block truncate text-xs text-charcoal/70">
                            {[
                              optionLabel(tOpt, 'timelinePhase', task.timelinePhase),
                              task.subtasks?.length ? `${subDone}/${task.subtasks.length}` : null,
                              who.join(', ') || null,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </span>
                        </span>
                        <span className={`shrink-0 text-right text-xs ${overdue ? 'font-medium text-red-800' : 'text-charcoal/70'}`}>
                          {task.day
                            ? new Date(`${task.day}T12:00:00Z`).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'short' })
                            : t('noDueDate')}
                          {overdue && <span className="block">{t('tasksOverdue')}</span>}
                        </span>
                      </Link>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        </div>
      </Reveal>

      {/* Guests & timeline */}
      <Stagger className="mt-8 grid grid-cols-1 gap-6 sm:mt-10 lg:grid-cols-2">
        <StaggerItem as="section" aria-labelledby="guests-heading" className={`${cardCls} p-5 sm:p-8`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className={eyebrowCls}>{t('guestRsvps')}</p>
              <h3 id="guests-heading" className="mt-1 font-serif text-3xl font-medium">
                {t('guestCount', { count: guestStats.total })}
              </h3>
            </div>
            {canSeeBudget && (
              <Link href="/dashboard/guests" className={`${btnSecondary} px-4 py-2.5`}>
                {t('manageGuests')}
              </Link>
            )}
          </div>
          <dl className="mt-6 grid grid-cols-3 gap-px overflow-hidden border border-linen bg-linen text-center">
            {[
              [t('attending'), guestStats.attending, 'text-sage'],
              [t('pending'), guestStats.pending, 'text-gold'],
              [t('declined'), guestStats.declined, 'text-charcoal/70'],
            ].map(([label, n, tone]) => (
              <div key={label as string} className="bg-paper py-4">
                <dd className={`font-serif text-3xl font-medium ${tone}`}>
                  <AnimatedNumber value={n as number} />
                </dd>
                <dt className="text-[11px] tracking-[0.2em] text-charcoal/70 uppercase">{label}</dt>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-charcoal/75">
            {t('guestNeeds', { dietary: guestStats.dietary, accommodation: guestStats.needsAccommodation })}
          </p>
          {Object.keys(dietary).length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-2">
              {Object.entries(dietary).map(([k, n]) => (
                <li key={k} className="rounded-full border border-linen bg-white px-2.5 py-0.5 text-xs capitalize">
                  {k} × {n}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-6 mb-1.5 text-xs text-charcoal/70">{t('shareRsvp')}</p>
          <CopyLink path={getPathname({ href: `/rsvp/${wedding.slug}`, locale })} />
        </StaggerItem>

        <StaggerItem as="section" aria-labelledby="timeline-heading" className={`${cardCls} p-5 sm:p-8`}>
          <p className={eyebrowCls}>{t('runOfShow')}</p>
          <h3 id="timeline-heading" className="mt-1 font-serif text-3xl font-medium">
            {t('timeline')}
          </h3>
          {timeline.length === 0 ? (
            <p className="mt-6 text-sm text-charcoal/75">{t('noTimeline')}</p>
          ) : (
            <ol className="mt-6">
              {timeline.map((item) => (
                <li key={item.id} className="relative grid grid-cols-[4rem_1fr] gap-3 border-l border-gold/50 py-2 pl-5 before:absolute before:top-4 before:-left-[4px] before:size-[7px] before:rounded-full before:bg-gold">
                  <span className="font-serif text-lg text-gold">{item.timeSlot}</span>
                  <span>
                    <span className="block">{item.title}</span>
                    <span className="text-xs text-charcoal/70">
                      {[item.locationArea, item.audience === 'Behind-the-Scenes Vendor Only' ? t('vendorsOnly') : null].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}
          <TimelineEditor
            weddingId={wedding.id}
            items={timeline.map((item) => ({
              id: item.id,
              timeSlot: item.timeSlot,
              title: item.title,
              locationArea: item.locationArea ?? null,
              audience: item.audience ?? null,
              notes: item.notes ?? null,
            }))}
          />
        </StaggerItem>
      </Stagger>
    </PageShell>
  )
}

function Policy({ label, value, unknown }: { label: string; value: string | null | undefined; unknown: string }) {
  return (
    <>
      <dt className="text-charcoal/70">{label}</dt>
      <dd className={value ? '' : 'text-charcoal/60 italic'}>{value || unknown}</dd>
    </>
  )
}
