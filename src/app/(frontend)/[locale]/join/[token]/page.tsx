import type { Metadata } from 'next'
import { getLocale, getTranslations } from 'next-intl/server'

import { btnPrimary, btnSecondary, cardCls, eyebrowCls } from '@/components/ui/styles'
import { Link, loginHref } from '@/i18n/navigation'
import { relId } from '@/lib/relation'
import { getCurrentUser, getPayloadClient } from '@/lib/session'
import { acceptProblem, inviteStatus } from '@/lib/team/logic'
import { accountExists, findInvite } from '@/lib/team/service'

import { switchAccountAction } from './actions'
import { JoinButton, NewAccountForm } from './JoinForms'

type Props = { params: Promise<{ token: string }> }

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('Join')
  // The URL is the secret: keep it out of search engines and off other sites
  return { title: t('metaTitle'), robots: { index: false, follow: false }, referrer: 'same-origin' }
}

export default async function JoinPage({ params }: Props) {
  const { token } = await params
  const [locale, t, user, payload] = await Promise.all([getLocale(), getTranslations('Join'), getCurrentUser(), getPayloadClient()])
  const invite = await findInvite(payload, token)
  const status = invite ? inviteStatus(invite) : 'invalid'

  if (!invite || status !== 'pending') {
    const reason = status === 'pending' ? 'invalid' : status
    return (
      <Shell eyebrow={t('eyebrow')} title={t(`${reason}.title`)}>
        <p className="text-charcoal/75">{t(`${reason}.body`)}</p>
        {reason === 'accepted' &&
          (user ? (
            <Link href="/dashboard" className={`${btnPrimary} mt-8`}>
              {t('openDashboard')}
            </Link>
          ) : (
            <a href={loginHref(locale, '/dashboard')} className={`${btnPrimary} mt-8`}>
              {t('signIn')}
            </a>
          ))}
      </Shell>
    )
  }

  const inviterId = relId(invite.invitedBy)
  const [wedding, inviter, hasAccount] = await Promise.all([
    payload.findByID({ collection: 'weddings', id: relId(invite.wedding)!, depth: 0, select: { title: true }, overrideAccess: true }),
    inviterId ? payload.findByID({ collection: 'users', id: inviterId, depth: 0, select: { name: true }, overrideAccess: true, disableErrors: true }) : null,
    user ? true : accountExists(payload, invite.email),
  ])
  const problem = user ? acceptProblem(invite, user) : null

  return (
    <Shell eyebrow={t('eyebrow')} title={wedding.title}>
      <p className="font-serif text-lg text-charcoal/75">
        {inviter ? t(`invitedBy.${invite.role}`, { name: inviter.name }) : t(`invited.${invite.role}`)}
      </p>
      <div className="mt-8">
        {!user && !hasAccount && <NewAccountForm token={token} name={invite.name} email={invite.email} />}
        {!user && hasAccount && (
          <>
            <p className="mb-6 text-charcoal/75">{t('haveAccount', { email: invite.email })}</p>
            <a href={loginHref(locale, `/join/${token}`)} className={btnPrimary}>
              {t('signInToJoin')}
            </a>
          </>
        )}
        {user && !problem && (
          <>
            <p className="mb-6 text-charcoal/75">
              {t('signedInAs', { email: user.email })}
              {invite.role !== 'vendor' && user.role === 'vendor' && <span className="mt-2 block">{t('staysVendor')}</span>}
            </p>
            <JoinButton token={token} />
          </>
        )}
        {user && problem && (
          <>
            <p className="mb-6 text-charcoal/75">
              {problem === 'wrongEmail' ? t('wrongAccount', { invited: invite.email, current: user.email }) : t('errors.accessTooBroad')}
            </p>
            <form action={switchAccountAction.bind(null, token)}>
              <button type="submit" className={btnSecondary}>
                {t('switchAccount')}
              </button>
            </form>
          </>
        )}
      </div>
    </Shell>
  )
}

function Shell({ eyebrow, title, children }: { eyebrow: string; title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-xl px-4 pt-10 text-center sm:px-6 sm:pt-16">
      <p className={eyebrowCls}>{eyebrow}</p>
      <h1 className="mt-5 font-serif text-4xl leading-tight font-medium text-balance sm:text-5xl">{title}</h1>
      <div className="mx-auto my-7 h-px w-16 bg-gold" />
      <div className={`${cardCls} p-6 sm:p-10`}>{children}</div>
    </div>
  )
}
