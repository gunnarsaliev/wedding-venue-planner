import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { Reveal } from '@/components/motion'
import { eyebrowCls } from '@/components/ui/styles'
import { INTL_LOCALE, type Locale } from '@/i18n/locales'
import { Link, loginHref, redirect as localeRedirect } from '@/i18n/navigation'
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

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-16 sm:px-6 sm:pt-10">
      <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold">
        {t('back')}
      </Link>
      <Reveal immediate className="mt-2 flex flex-wrap items-end justify-between gap-4 border-b border-linen pb-6">
        <div>
          <p className={eyebrowCls}>{wedding.title}</p>
          <h1 className="mt-1 font-serif text-4xl font-medium sm:text-5xl">{t('heading')}</h1>
          <p className="mt-2 max-w-2xl text-charcoal/75">{isVendor ? t('introVendor') : t('intro')}</p>
        </div>
        <div className="flex flex-col items-start gap-3 sm:items-end">
          {wedding.weddingDate && (
            <p className="text-sm text-charcoal/75 sm:text-right">
              {new Date(wedding.weddingDate).toLocaleDateString(INTL_LOCALE[locale], { day: 'numeric', month: 'long', year: 'numeric' })}
              {days !== null && days >= 0 && <span className="block font-serif text-2xl text-gold">{t('daysToGo', { count: days })}</span>}
            </p>
          )}
          <TasksNav current="checklist" />
        </div>
      </Reveal>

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
    </div>
  )
}
