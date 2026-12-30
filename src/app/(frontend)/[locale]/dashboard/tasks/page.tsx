import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { PageShell } from '@/components/ui/Hero'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { daysUntil } from '@/lib/overview'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'
import { loadPeople } from '@/lib/team/service'
import { toDay } from '@/lib/tasks/logic'
import { phasePlan } from '@/lib/tasks/phases'
import { loadWeddingTasks } from '@/lib/tasks/service'

import { TaskBoard } from './TaskBoard'
import { TasksNav } from './TasksNav'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Tasks')
  return { title: t('metaTitle') }
}

const parseId = (value: string | string[] | undefined) => {
  const id = Number(Array.isArray(value) ? value[0] : value)
  return Number.isInteger(id) && id > 0 ? id : null
}

/** The checklist of the active wedding (switch weddings in the sidebar). */
export default async function TasksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [locale, t, params] = await Promise.all([getLocale() as Promise<Locale>, getTranslations('Tasks'), searchParams])
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/dashboard/tasks'))
  const wedding = await resolveActiveWedding(user)
  if (!wedding) return localeRedirect({ href: '/dashboard', locale })

  const payload = await getPayloadClient()
  const [tasks, people] = await Promise.all([loadWeddingTasks(payload, user, wedding.id), loadPeople(payload, wedding)])
  const days = daysUntil(wedding.weddingDate)
  const isVendor = user.role === 'vendor'
  const date = wedding.weddingDate && new Date(wedding.weddingDate).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <PageShell
      person={{ name: user.name, city: wedding.city }}
      title={t('heading')}
      subtitle={
        <>
          {/* Phones: date · guests · city. Desktop: date · countdown. */}
          <span className="lg:hidden">{[date, wedding.estimatedGuests ? t('guestCount', { count: wedding.estimatedGuests }) : null, wedding.city].filter(Boolean).join(' · ')}</span>
          <span className="hidden lg:inline">{[date, days !== null && days >= 0 ? t('daysToGo', { count: days }) : null].filter(Boolean).join(' · ')}</span>
        </>
      }
    >
      <div className="hidden justify-center lg:flex">
        <TasksNav current="checklist" />
      </div>

      <TaskBoard
        key={wedding.id}
        weddingId={wedding.id}
        weddingDay={toDay(wedding.weddingDate)}
        plan={phasePlan(toDay(wedding.weddingDate), wedding.createdAt)}
        tasks={tasks}
        people={people.map(({ id, name }) => ({ id, name }))}
        me={{ id: user.id, name: user.name || user.email }}
        permissions={{ canAssign: !isVendor, canManage: !isVendor }}
        initialTaskId={parseId(params.task)}
      />
    </PageShell>
  )
}
