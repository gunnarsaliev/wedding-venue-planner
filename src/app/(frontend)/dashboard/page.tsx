import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import type { Payload } from 'payload'

import { AnimatedNumber, ProgressBar, Reveal, Stagger, StaggerItem } from '@/components/motion'
import { CopyLink } from '@/components/ui/CopyLink'
import { btnPrimary, btnSecondary, cardCls, eyebrowCls } from '@/components/ui/styles'
import { EXPENSE_CATEGORIES, ONBOARDING_FUNDING_SOURCES } from '@/lib/constants'
import { formatMoney, summarizeFinances } from '@/lib/finance'
import { daysUntil, summarizeGuests } from '@/lib/overview'
import { relIds } from '@/lib/relation'
import { getCurrentUser, getPayloadClient, getUserWeddings, resolveActiveWedding } from '@/lib/session'
import type { BudgetItem, Guest, Location, Task, User, Wedding, WeddingTimeline } from '@/payload-types'

import { selectWeddingAction } from '../actions'
import { BudgetManager, type BudgetRow } from './BudgetManager'
import { TaskManager, type TaskRow } from './TaskManager'
import { TimelineEditor } from './TimelineEditor'

export const metadata: Metadata = { title: 'Dashboard' }

/** Runs a query as the user; collections they can't access yield an empty list. */
async function scoped<T>(fn: () => Promise<{ docs: T[] }>): Promise<T[]> {
  try {
    return (await fn()).docs
  } catch {
    return []
  }
}

async function loadWorkspace(payload: Payload, user: User, weddingId: number) {
  const base = { where: { wedding: { equals: weddingId } }, user, overrideAccess: false, depth: 0, pagination: false } as const
  const [tasks, budget, venues, guests, timeline] = await Promise.all([
    scoped<Task>(() => payload.find({ collection: 'tasks', ...base, sort: 'dueDate', limit: 2000 })),
    scoped<BudgetItem>(() => payload.find({ collection: 'budget-items', ...base, limit: 2000 })),
    scoped<Location>(() => payload.find({ collection: 'locations', ...base, sort: '-updatedAt', limit: 200 })),
    scoped<Guest>(() => payload.find({ collection: 'guests', ...base, limit: 5000 })),
    scoped<WeddingTimeline>(() => payload.find({ collection: 'wedding-timeline', ...base, sort: 'timeSlot', limit: 100 })),
  ])
  return { tasks, budget, venues, guests, timeline }
}

async function loadPortfolioProgress(payload: Payload, weddings: Wedding[]) {
  if (weddings.length === 0) return new Map<number, { done: number; total: number }>()
  const { docs } = await payload.find({
    collection: 'tasks',
    where: { wedding: { in: weddings.map((w) => w.id) } },
    select: { status: true, wedding: true },
    depth: 0,
    limit: 20000,
    pagination: false,
    overrideAccess: true, // ids already restricted to the user's weddings
  })
  const map = new Map<number, { done: number; total: number }>()
  for (const t of docs) {
    const id = typeof t.wedding === 'object' ? t.wedding.id : t.wedding
    const entry = map.get(id) ?? { done: 0, total: 0 }
    entry.total++
    if (t.status === 'done') entry.done++
    map.set(id, entry)
  }
  return map
}

export default async function DashboardPage() {
  const user = await getCurrentUser()
  if (!user) redirect('/admin/login?redirect=%2Fdashboard')

  const payload = await getPayloadClient()
  const isAgency = user.role === 'agency_planner' || user.role === 'super_admin'
  const [weddings, active] = await Promise.all([getUserWeddings(user), resolveActiveWedding(user)])

  if (user.role === 'couple' && (!active || !active.onboardingCompleted)) redirect('/onboarding')

  const progress = isAgency ? await loadPortfolioProgress(payload, weddings) : null

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
      {isAgency && (
        <section aria-labelledby="portfolio-heading" className="mb-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className={eyebrowCls}>{user.agencyName || 'Agency'} · Client Portfolio</p>
              <h1 id="portfolio-heading" className="mt-1 font-serif text-3xl font-medium sm:text-4xl">
                Your client weddings
              </h1>
            </div>
            <Link href="/onboarding?newClient=true" className={btnPrimary}>
              + New Client Wedding
            </Link>
          </div>
          {weddings.length === 0 ? (
            <p className={`${cardCls} mt-6 px-6 py-10 text-center text-charcoal/75`}>
              No client weddings yet. Onboard your first couple to get started.
            </p>
          ) : (
            <Stagger as="ul" immediate className="-mx-4 mt-6 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pt-1 pb-3 sm:mx-0 sm:px-0">
              {weddings.map((w) => {
                const p = progress?.get(w.id) ?? { done: 0, total: 0 }
                const pct = p.total ? Math.round((p.done / p.total) * 100) : 0
                const days = daysUntil(w.weddingDate)
                const isActive = active?.id === w.id
                return (
                  <StaggerItem as="li" key={w.id} className="w-[78vw] max-w-64 shrink-0 snap-start sm:w-64">
                    <form action={selectWeddingAction}>
                      <input type="hidden" name="weddingId" value={w.id} />
                      <button
                        type="submit"
                        aria-current={isActive ? 'true' : undefined}
                        className={`card-lift w-full border p-5 text-left ${isActive ? 'border-sage bg-sage-soft shadow-[inset_0_0_0_1px_var(--color-sage)]' : 'border-linen bg-paper'}`}
                      >
                        <span className="block truncate font-serif text-xl font-medium">{w.title}</span>
                        <span className="mt-1 block text-xs text-charcoal/70">
                          {[w.city, days !== null ? (days >= 0 ? `in ${days} days` : 'married 💍') : 'date TBC'].filter(Boolean).join(' · ')}
                        </span>
                        <ProgressBar value={pct} className="mt-4 h-1 bg-linen" label={`${w.title} readiness`} />
                        <span className="mt-1.5 block text-[11px] text-charcoal/70">
                          {w.onboardingCompleted ? `${pct}% ready · ${p.done}/${p.total} tasks` : 'Onboarding pending'}
                        </span>
                      </button>
                    </form>
                  </StaggerItem>
                )
              })}
            </Stagger>
          )}
        </section>
      )}

      {active ? <Workspace payload={payload} user={user} wedding={active} /> : !isAgency && (
        <p className={`${cardCls} px-6 py-10 text-center text-charcoal/75`}>You haven’t been added to a wedding yet.</p>
      )}
    </div>
  )
}

async function Workspace({ payload, user, wedding }: { payload: Payload; user: User; wedding: Wedding }) {
  const { tasks, budget, venues, guests, timeline } = await loadWorkspace(payload, user, wedding.id)
  const currency = wedding.currency || 'EUR'
  const money = (n: number) => formatMoney(n, currency)
  const fin = summarizeFinances(budget)
  const guestStats = summarizeGuests(guests)
  const days = daysUntil(wedding.weddingDate)
  const canSeeBudget = user.role !== 'vendor'

  const taskRows: TaskRow[] = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    category: t.category ?? null,
    timelinePhase: t.timelinePhase ?? null,
    status: (t.status ?? 'todo') as TaskRow['status'],
    dueDate: t.dueDate ?? null,
    assignedTo: relIds(t.assignedTo),
    subtasks: (t.subtasks ?? []).map((s, i) => ({ id: s.id ?? String(i), label: s.label, done: Boolean(s.done) })),
  }))

  const dietary = guests
    .filter((g) => g.rsvpStatus !== 'Declined' && g.dietaryRestrictions?.trim())
    .reduce<Record<string, number>>((acc, g) => {
      const key = g.dietaryRestrictions!.trim().toLowerCase()
      acc[key] = (acc[key] ?? 0) + 1
      return acc
    }, {})

  return (
    <>
      <Reveal as="header" immediate className="flex flex-wrap items-end justify-between gap-6 border-b border-linen pb-8">
        <div>
          <p className={eyebrowCls}>Workspace Command Center</p>
          <h2 className="mt-2 font-serif text-4xl leading-tight font-medium text-balance sm:text-5xl">{wedding.title}</h2>
          <p className="mt-2 text-sm text-charcoal/75">
            {[
              wedding.weddingDate && new Date(wedding.weddingDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
              wedding.city,
              wedding.estimatedGuests ? `~${wedding.estimatedGuests} guests` : null,
            ]
              .filter(Boolean)
              .join(' · ') || 'Add your date and city in onboarding'}
          </p>
        </div>
        {days !== null && (
          <div className="sm:text-right">
            <p className="font-serif text-5xl leading-none font-medium text-gold sm:text-6xl">
              <AnimatedNumber value={Math.max(days, 0)} />
            </p>
            <p className="text-[11px] tracking-[0.3em] text-sage uppercase">{days >= 0 ? 'days to go' : 'days — congratulations!'}</p>
          </div>
        )}
      </Reveal>

      {!wedding.onboardingCompleted && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border border-gold/40 bg-gold/5 px-6 py-4">
          <p className="font-serif text-lg">This wedding hasn’t been set up yet. Finish onboarding to get a tailored checklist and budget.</p>
          <Link href="/onboarding" className={btnPrimary}>
            Finish setup
          </Link>
        </div>
      )}

      {/* Financial overview */}
      {canSeeBudget && (
        <Reveal as="section" aria-labelledby="fin-heading" className={`${cardCls} mt-8 p-5 sm:mt-10 sm:p-8`}>
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className={eyebrowCls}>Financial Overview</p>
              <h3 id="fin-heading" className="mt-1 font-serif text-3xl font-medium">
                Funding vs. expenses
              </h3>
            </div>
            <a href="#budget-entries" className="min-h-11 content-center text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold">
              Manage entries ↓
            </a>
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden border border-linen bg-linen md:grid-cols-5">
            {(
              [
                ['Total pledged funding', fin.totalPledged, ''],
                ['Committed expenses', fin.totalCommitted, ''],
                ['Paid to date', fin.paidToDate, ''],
                ['Remaining balance', fin.remainingBalance, ''],
                [fin.netSurplus >= 0 ? 'Net surplus' : 'Funding gap', Math.abs(fin.netSurplus), fin.netSurplus >= 0 ? 'text-sage' : 'text-red-800'],
              ] as const
            ).map(([label, value, tone]) => (
              <div key={label} className="bg-paper px-4 py-4 transition-colors duration-300 last:col-span-2 hover:bg-white sm:px-5 sm:py-5 md:last:col-span-1">
                <dt className="text-[11px] tracking-[0.2em] text-charcoal/75 uppercase">{label}</dt>
                <dd className={`mt-1 font-serif text-xl font-medium sm:text-2xl ${tone}`}>
                  <AnimatedNumber value={value} currency={currency} />
                </dd>
              </div>
            ))}
          </dl>

          <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_1.4fr]">
            <div>
              <h4 className="text-xs font-medium tracking-[0.15em] uppercase">Pledged by contributor</h4>
              <ul className="mt-4 space-y-3">
                {ONBOARDING_FUNDING_SOURCES.map(({ source }) => {
                  const v = fin.pledgedBySource[source] ?? 0
                  const pct = fin.totalPledged ? (v / fin.totalPledged) * 100 : 0
                  return (
                    <li key={source}>
                      <div className="flex justify-between text-sm">
                        <span>{source}</span>
                        <span className="tabular-nums">{money(v)}</span>
                      </div>
                      <ProgressBar value={pct} className="mt-1 h-1.5 bg-linen" barClassName="bg-gold" label={`${source} share of funding`} />
                    </li>
                  )
                })}
                {(() => {
                  const other = fin.totalPledged - ONBOARDING_FUNDING_SOURCES.reduce((s, { source }) => s + (fin.pledgedBySource[source] ?? 0), 0)
                  return other > 0 ? (
                    <li className="flex justify-between text-sm text-charcoal/75">
                      <span>Other contributors</span>
                      <span className="tabular-nums">{money(other)}</span>
                    </li>
                  ) : null
                })()}
              </ul>
            </div>
            <div>
              <h4 className="text-xs font-medium tracking-[0.15em] uppercase">Expenses by category</h4>
              <table className="mt-4 w-full text-sm">
                <thead className="sr-only">
                  <tr>
                    <th>Category</th>
                    <th>Committed</th>
                    <th>Paid</th>
                  </tr>
                </thead>
                <tbody>
                  {EXPENSE_CATEGORIES.map((c) => {
                    const row = fin.byCategory[c]
                    return (
                      <tr key={c} className="border-b border-linen transition-colors last:border-0 hover:bg-ivory">
                        <td className="py-2 pr-2">{c}</td>
                        <td className="py-2 text-right tabular-nums">
                          {money(row.committed)}
                          <span className="block text-xs text-charcoal/75 sm:hidden">{money(row.paid)} paid</span>
                        </td>
                        <td className="hidden py-2 pl-4 text-right text-charcoal/75 tabular-nums sm:table-cell">{money(row.paid)} paid</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div id="budget-entries">
            <BudgetManager
              weddingId={wedding.id}
              currency={currency}
              entries={budget.map(
                (b): BudgetRow => ({
                  id: b.id,
                  entryType: b.entryType === 'fund' ? 'fund' : 'expense',
                  title: b.title,
                  category: b.category ?? null,
                  estimatedCost: b.estimatedCost ?? null,
                  actualCost: b.actualCost ?? null,
                  paidAmount: b.paidAmount ?? null,
                  remainingBalance: b.remainingBalance ?? null,
                  paymentStatus: b.paymentStatus ?? null,
                  dueDate: b.dueDate ?? null,
                  fundingSource: b.fundingSource ?? null,
                  fundingStatus: b.fundingStatus ?? null,
                  pledgedAmount: b.pledgedAmount ?? null,
                  receivedAmount: b.receivedAmount ?? null,
                  notes: b.notes ?? null,
                }),
              )}
            />
          </div>
        </Reveal>
      )}

      {/* Venues */}
      <Reveal as="section" aria-labelledby="venues-heading" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className={eyebrowCls}>Venue Shortlist & Policies</p>
            <h3 id="venues-heading" className="mt-1 font-serif text-3xl font-medium">
              Compare your venues
            </h3>
          </div>
          <div className="w-full max-w-md">
            <p className="mb-1.5 text-xs text-charcoal/70">Send venues this questionnaire link:</p>
            <CopyLink path={`/submit-venue/${wedding.slug}`} />
          </div>
        </div>
        {venues.length === 0 ? (
          <p className={`${cardCls} mt-6 px-6 py-10 text-center text-charcoal/75`}>
            No venues yet. Share the questionnaire link with venues, or add one in the admin.
          </p>
        ) : (
          <Stagger as="ul" className="mt-6 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {venues.map((v) => (
              <StaggerItem as="li" key={v.id} className={`${cardCls} card-lift flex flex-col p-6`}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] tracking-[0.2em] text-sage uppercase">
                      {v.venueType} · {v.city}
                    </p>
                    <h4 className="mt-1 truncate font-serif text-2xl font-medium">{v.name}</h4>
                  </div>
                  <span className={`shrink-0 px-2 py-0.5 text-[11px] tracking-[0.15em] uppercase ${v.status === 'Booked' ? 'bg-gold text-paper' : v.status === 'Rejected' ? 'bg-linen text-charcoal/70' : 'border border-sage/40 text-sage'}`}>
                    {v.status}
                  </span>
                </div>
                {v.rating ? <p className="mt-1 text-gold" aria-label={`Rated ${v.rating} of 5`}>{'★'.repeat(v.rating)}<span className="text-charcoal/20">{'★'.repeat(5 - v.rating)}</span></p> : null}
                <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
                  <Policy label="Capacity" value={v.minGuests || v.maxGuests ? `${v.minGuests ?? '?'}–${v.maxGuests ?? '?'} guests` : null} />
                  <Policy label="Per person" value={v.pricePerPerson != null ? money(v.pricePerPerson) : null} />
                  <Policy label="Cake cutting" value={v.hasCakeCuttingFee ? v.cakeCuttingFeeDetails || 'Fee applies' : v.hasCakeCuttingFee === false ? 'No fee' : null} />
                  <Policy label="Corkage" value={v.outsideAlcoholAllowed ? v.corkageFeePerBottle || 'Allowed' : 'Not allowed'} />
                  <Policy label="Outdoor ceremony" value={v.hasOutdoorCeremonySpace ? v.outdoorCeremonyCost || 'Available' : 'Not available'} />
                  <Policy label="Check-in" value={v.checkInTime} />
                  <Policy label="Room discount" value={v.hasGuestAccommodationDiscount ? v.accommodationDiscountDetails || 'Yes' : 'No'} />
                </dl>
                <Link href={`/admin/collections/locations/${v.id}`} className="mt-auto pt-5 text-[11px] tracking-[0.15em] text-sage uppercase hover:text-gold">
                  Open full details →
                </Link>
              </StaggerItem>
            ))}
          </Stagger>
        )}
      </Reveal>

      {/* Tasks */}
      <Reveal as="section" aria-labelledby="tasks-heading" className={`${cardCls} mt-8 p-5 sm:mt-10 sm:p-8`}>
        <p className={eyebrowCls}>Categorized Task Manager</p>
        <h3 id="tasks-heading" className="mt-1 mb-6 font-serif text-3xl font-medium">
          Your checklist
        </h3>
        <TaskManager tasks={taskRows} currentUserId={user.id} />
      </Reveal>

      {/* Guests & timeline */}
      <Stagger className="mt-8 grid gap-6 sm:mt-10 lg:grid-cols-2">
        <StaggerItem as="section" aria-labelledby="guests-heading" className={`${cardCls} p-5 sm:p-8`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className={eyebrowCls}>Guest RSVPs</p>
              <h3 id="guests-heading" className="mt-1 font-serif text-3xl font-medium">
                {guestStats.total} {guestStats.total === 1 ? 'guest' : 'guests'}
              </h3>
            </div>
            {canSeeBudget && (
              <Link href="/dashboard/guests" className={`${btnSecondary} px-4 py-2.5`}>
                Manage guests →
              </Link>
            )}
          </div>
          <dl className="mt-6 grid grid-cols-3 gap-px overflow-hidden border border-linen bg-linen text-center">
            {[
              ['Attending', guestStats.attending, 'text-sage'],
              ['Pending', guestStats.pending, 'text-gold'],
              ['Declined', guestStats.declined, 'text-charcoal/70'],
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
            {guestStats.dietary} with dietary needs · {guestStats.needsAccommodation} need accommodation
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
          <p className="mt-6 mb-1.5 text-xs text-charcoal/70">Share your RSVP link with guests:</p>
          <CopyLink path={`/rsvp/${wedding.slug}`} />
        </StaggerItem>

        <StaggerItem as="section" aria-labelledby="timeline-heading" className={`${cardCls} p-5 sm:p-8`}>
          <p className={eyebrowCls}>Day-of Run-of-Show</p>
          <h3 id="timeline-heading" className="mt-1 font-serif text-3xl font-medium">
            Timeline
          </h3>
          {timeline.length === 0 ? (
            <p className="mt-6 text-sm text-charcoal/75">No timeline items yet.</p>
          ) : (
            <ol className="mt-6">
              {timeline.map((t) => (
                <li key={t.id} className="relative grid grid-cols-[4rem_1fr] gap-3 border-l border-gold/50 py-2 pl-5 before:absolute before:top-4 before:-left-[4px] before:size-[7px] before:rounded-full before:bg-gold">
                  <span className="font-serif text-lg text-gold">{t.timeSlot}</span>
                  <span>
                    <span className="block">{t.title}</span>
                    <span className="text-xs text-charcoal/70">
                      {[t.locationArea, t.audience === 'Behind-the-Scenes Vendor Only' ? 'Vendors only' : null].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </li>
              ))}
            </ol>
          )}
          <TimelineEditor
            weddingId={wedding.id}
            items={timeline.map((t) => ({
              id: t.id,
              timeSlot: t.timeSlot,
              title: t.title,
              locationArea: t.locationArea ?? null,
              audience: t.audience ?? null,
              notes: t.notes ?? null,
            }))}
          />
        </StaggerItem>
      </Stagger>
    </>
  )
}

function Policy({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <>
      <dt className="text-charcoal/70">{label}</dt>
      <dd className={value ? '' : 'text-charcoal/60 italic'}>{value || 'Unknown'}</dd>
    </>
  )
}
