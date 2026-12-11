import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'

import { canManageTeam } from '@/access/workspaceAccess'
import { Reveal } from '@/components/motion'
import { cardCls, eyebrowCls } from '@/components/ui/styles'
import { Link, loginHref, redirect as localeRedirect } from '@/i18n/navigation'
import { relIds } from '@/lib/relation'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'
import { loadOpenInvites, loadPeople } from '@/lib/team/service'

import { TeamManager } from './TeamManager'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Team')
  return { title: t('metaTitle'), robots: { index: false } }
}

export default async function TeamPage() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations('Team')])
  const user = await getCurrentUser()
  if (!user) redirect(loginHref(locale, '/dashboard/team'))
  const active = await resolveActiveWedding(user)
  if (!active) return localeRedirect({ href: '/dashboard', locale })

  const back = (
    <Link href="/dashboard" className="inline-flex min-h-11 items-center gap-1.5 text-xs font-medium tracking-[0.15em] text-sage uppercase hover:text-gold">
      {t('back')}
    </Link>
  )

  if (user.role === 'vendor') {
    return (
      <div className="mx-auto max-w-3xl px-4 pt-6 sm:px-6 sm:pt-10">
        {back}
        <p className={`${cardCls} mt-4 px-6 py-10 text-center text-charcoal/75`}>{t('vendorBlocked')}</p>
      </div>
    )
  }

  const payload = await getPayloadClient()
  const asUser = { user, overrideAccess: false as const, depth: 0 }
  // Reading the wedding as the user confirms access before the team is loaded
  const wedding = await payload.findByID({
    collection: 'weddings',
    id: active.id,
    select: { title: true, owner: true, coupleUsers: true, teamUsers: true },
    ...asUser,
  })
  const canManage = canManageTeam(user, wedding)
  const [people, invites, tasks] = await Promise.all([
    loadPeople(payload, wedding),
    canManage ? loadOpenInvites(payload, wedding.id) : [],
    payload.find({
      collection: 'tasks',
      where: { wedding: { equals: wedding.id } },
      sort: 'dueDate',
      limit: 2000,
      pagination: false,
      select: { title: true, status: true, dueDate: true, assignedTo: true },
      ...asUser,
    }),
  ])

  return (
    <div className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 sm:pt-10">
      {back}
      <Reveal immediate className="mt-2 border-b border-linen pb-5">
        <p className={eyebrowCls}>{wedding.title}</p>
        <h1 className="mt-1 font-serif text-4xl font-medium sm:text-5xl">{t('heading')}</h1>
        <p className="mt-2 max-w-2xl text-charcoal/75">{t('intro')}</p>
      </Reveal>
      <TeamManager
        weddingId={wedding.id}
        weddingTitle={wedding.title}
        currentUserId={user.id}
        canManage={canManage}
        people={people}
        invites={invites}
        tasks={tasks.docs.map((task) => ({
          id: task.id,
          title: task.title,
          done: task.status === 'done',
          dueDate: task.dueDate ?? null,
          assignedTo: relIds(task.assignedTo),
        }))}
      />
    </div>
  )
}
