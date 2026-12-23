import 'server-only'

import { getTranslations } from 'next-intl/server'
import type { Payload } from 'payload'

import type { Locale } from '@/i18n/locales'
import { SITE_NAME, siteUrl } from '@/lib/seo'
import { INVITE_DAYS, type InviteRole } from '@/lib/team/logic'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** True when a real email adapter is configured (otherwise Payload only logs emails). */
export const emailEnabled = () => Boolean(process.env.RESEND_API_KEY?.trim())

/**
 * Emails a team invite with its one-time join link, in `locale`.
 * Returns whether it was sent; never throws (the invite works without it).
 */
export async function sendInviteEmail(
  payload: Payload,
  { to, name, role, weddingTitle, inviterName, path, locale }: { to: string; name: string; role: InviteRole; weddingTitle: string; inviterName: string; path: string; locale: Locale },
): Promise<boolean> {
  if (!emailEnabled()) return false
  try {
    const t = await getTranslations({ locale, namespace: 'InviteEmail' })
    const roles = await getTranslations({ locale, namespace: 'Team.roles' })
    const url = `${siteUrl()}${path}`
    const vars = { name, inviter: inviterName, wedding: weddingTitle, role: roles(role), days: INVITE_DAYS }
    const subject = t('subject', vars)
    const text = [t('greeting', vars), '', t('body', vars), '', `${t('cta')}: ${url}`, '', t('expires', vars), t('ignore'), '', SITE_NAME].join('\n')
    const html = `<!doctype html><html lang="${locale}"><body style="margin:0;background:#f6f3ee;padding:32px 16px;font-family:Georgia,'Times New Roman',serif;color:#232120">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#fffdf9;border:1px solid #e8e1d6">
<tr><td style="padding:32px 32px 8px;font-size:12px;letter-spacing:.3em;text-transform:uppercase;color:#7d8c6f;font-family:Arial,sans-serif">${esc(SITE_NAME)}</td></tr>
<tr><td style="padding:8px 32px 0;font-size:26px;line-height:1.3">${esc(t('heading', vars))}</td></tr>
<tr><td style="padding:16px 32px 0;font-size:16px;line-height:1.6;font-family:Arial,sans-serif">${esc(t('greeting', vars))}<br><br>${esc(t('body', vars))}</td></tr>
<tr><td style="padding:28px 32px"><a href="${esc(url)}" style="display:inline-block;background:#7d8c6f;color:#fffdf9;text-decoration:none;padding:14px 28px;font-family:Arial,sans-serif;font-size:15px">${esc(t('cta'))}</a></td></tr>
<tr><td style="padding:0 32px 32px;font-size:13px;line-height:1.6;color:#6b6560;font-family:Arial,sans-serif">${esc(t('expires', vars))} ${esc(t('ignore'))}<br><br><a href="${esc(url)}" style="color:#6b6560;word-break:break-all">${esc(url)}</a></td></tr>
</table></td></tr></table></body></html>`
    await payload.sendEmail({ to, subject, text, html })
    return true
  } catch (error) {
    console.error('[invite email]', error)
    return false
  }
}
