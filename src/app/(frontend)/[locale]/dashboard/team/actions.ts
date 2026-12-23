'use server'

/**
 * Server actions for the Team page. Invites are closed to everyone but super
 * admins, so these check `canManageTeam` first and then use the team service.
 * Assigning tasks is `setTaskAssigneeAction` in ../actions, as the signed-in user.
 */
import { getLocale, getTranslations } from 'next-intl/server'
import { revalidatePath, updateTag } from 'next/cache'
import { z } from 'zod'

import { canManageTeam } from '@/access/workspaceAccess'
import type { Locale } from '@/i18n/locales'
import { getPathname } from '@/i18n/navigation'
import { sendInviteEmail } from '@/lib/email/inviteEmail'
import { cacheTags } from '@/lib/cache/tags'
import { getCurrentUser, getPayloadClient } from '@/lib/session'
import { TEAM_PAGE_ROLES } from '@/lib/team/logic'
import { cancelInvite, createInvite, loadPeople, removeMember, renewInvite } from '@/lib/team/service'

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string }

class ActionError extends Error {}

/** The wedding, once the signed-in user is confirmed to manage its team. */
async function context(weddingId: number) {
  const t = await getTranslations('Actions')
  const user = await getCurrentUser()
  if (!user) throw new ActionError(t('signInAgain'))
  const payload = await getPayloadClient()
  const wedding = await payload.findByID({ collection: 'weddings', id: weddingId, depth: 0, user, overrideAccess: false, disableErrors: true })
  if (!wedding) throw new ActionError(t('noAccess'))
  if (!canManageTeam(user, wedding)) throw new ActionError(t('noPermission'))
  return { payload, user, wedding }
}

async function run<T extends object>(fn: () => Promise<T>): Promise<Result<T>> {
  try {
    const data = await fn()
    revalidatePath('/[locale]/dashboard/team', 'page')
    return { ok: true, ...data }
  } catch (error) {
    if (error instanceof ActionError) return { ok: false, error: error.message }
    console.error('[team]', error)
    return { ok: false, error: (await getTranslations('Team'))('errors.generic') }
  }
}

const id = z.number().int().positive()
const joinPath = async (token: string) => getPathname({ href: `/join/${token}`, locale: await getLocale() })

const inviteInput = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.email().trim().toLowerCase(),
  role: z.enum(TEAM_PAGE_ROLES),
})

/** What the link dialog needs: the join path, and whether it was also emailed. */
type InviteLink = { path: string; email: string; emailed: boolean }

export async function inviteAction(input: { weddingId: number } & z.input<typeof inviteInput>): Promise<Result<InviteLink>> {
  const weddingId = id.parse(input.weddingId)
  const t = await getTranslations('Team')
  const parsed = inviteInput.safeParse({ ...input, email: input.email.trim() })
  if (!parsed.success) return { ok: false, error: t('errors.invalid') }
  return run(async () => {
    const { payload, user, wedding } = await context(weddingId)
    const people = await loadPeople(payload, wedding)
    if (people.some((p) => p.email.toLowerCase() === parsed.data.email)) throw new ActionError(t('errors.alreadyMember'))
    const path = await joinPath(await createInvite(payload, { weddingId, invitedBy: user.id, ...parsed.data }))
    const emailed = await sendInviteEmail(payload, {
      to: parsed.data.email,
      name: parsed.data.name,
      role: parsed.data.role,
      weddingTitle: wedding.title,
      inviterName: user.name || user.email,
      path,
      locale: (await getLocale()) as Locale,
    })
    return { path, email: parsed.data.email, emailed }
  })
}

export async function renewInviteAction(input: { weddingId: number; inviteId: number }): Promise<Result<InviteLink>> {
  const weddingId = id.parse(input.weddingId)
  const inviteId = id.parse(input.inviteId)
  return run(async () => {
    const { payload, user, wedding } = await context(weddingId)
    const invite = await renewInvite(payload, weddingId, inviteId)
    if (!invite) throw new ActionError((await getTranslations('Team'))('errors.inviteGone'))
    const path = await joinPath(invite.token)
    const emailed = await sendInviteEmail(payload, {
      to: invite.email,
      name: invite.name,
      role: invite.role,
      weddingTitle: wedding.title,
      inviterName: user.name || user.email,
      path,
      locale: (await getLocale()) as Locale,
    })
    return { path, email: invite.email, emailed }
  })
}

export async function cancelInviteAction(input: { weddingId: number; inviteId: number }): Promise<Result> {
  const weddingId = id.parse(input.weddingId)
  const inviteId = id.parse(input.inviteId)
  return run(async () => {
    const { payload } = await context(weddingId)
    if (!(await cancelInvite(payload, weddingId, inviteId))) throw new ActionError((await getTranslations('Team'))('errors.inviteGone'))
    return {}
  })
}

export async function removeMemberAction(input: { weddingId: number; userId: number }): Promise<Result> {
  const weddingId = id.parse(input.weddingId)
  const userId = id.parse(input.userId)
  return run(async () => {
    const { payload, user } = await context(weddingId)
    if (userId === user.id || !(await removeMember(payload, weddingId, userId))) {
      throw new ActionError((await getTranslations('Team'))('errors.cannotRemove'))
    }
    updateTag(cacheTags.weddings) // committed now: drop anything cached mid-transaction
    revalidatePath('/[locale]/dashboard', 'page')
    return {}
  })
}
