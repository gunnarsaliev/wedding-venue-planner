import { convertToModelMessages, createUIMessageStreamResponse, isStepCount, streamText, tool, toUIMessageStream, type UIMessage } from 'ai'
import { z } from 'zod'

import { isLocale, type Locale } from '@/i18n/locales'
import { getEveModel } from '@/lib/ai/model'
import { CURRENCIES, EXPENSE_CATEGORIES, ONBOARDING_FUNDING_SOURCES, PRIORITIES } from '@/lib/constants'
import { canCreateWedding, finishOnboarding } from '@/lib/onboarding/finishOnboarding'
import { getCurrentUser, getPayloadClient, resolveActiveWedding } from '@/lib/session'
import type { User, Wedding } from '@/payload-types'

export const maxDuration = 60

const bodySchema = z.object({
  messages: z.array(z.custom<UIMessage>((m) => typeof m === 'object' && m !== null && 'role' in m)).max(120),
  locale: z.string().nullish(),
  newClient: z.boolean().nullish(),
})

const FUNDING_KEYS = ONBOARDING_FUNDING_SOURCES.map((f) => f.key) as [string, ...string[]]
const PRIORITY_VALUES = PRIORITIES.map((p) => p.value) as [(typeof PRIORITIES)[number]['value'], ...(typeof PRIORITIES)[number]['value'][]]
const optionalEmail = z.email().optional().describe('Leave out when not given')

const onboardingInput = z.object({
  title: z.string().min(2).max(160).describe('Wedding name, usually the couple’s first names, e.g. "Maria & Ivan"'),
  weddingDate: z.iso.date().optional().describe('YYYY-MM-DD; leave out if not decided'),
  city: z.string().max(120).optional(),
  estimatedGuests: z.number().int().min(0).max(5000).optional(),
  currency: z.enum(CURRENCIES),
  priorities: z.array(z.enum(PRIORITY_VALUES)).describe('Elements that matter to them; can be empty'),
  funding: z
    .array(z.object({ source: z.enum(FUNDING_KEYS), amount: z.number().min(0).max(100_000_000) }))
    .describe('Money pledged towards the wedding, per contributor; can be empty'),
  targets: z
    .array(z.object({ category: z.enum(EXPENSE_CATEGORIES), amount: z.number().min(0).max(100_000_000) }))
    .describe('Optional budget targets per expense category; can be empty'),
  partnerName: z.string().max(120).optional(),
  partnerEmail: optionalEmail,
  coordinatorName: z.string().max(120).optional(),
  coordinatorEmail: optionalEmail,
})

function systemPrompt({
  user,
  locale,
  agencyMode,
  wedding,
}: {
  user: User
  locale: Locale
  agencyMode: boolean
  wedding: Pick<Wedding, 'title' | 'weddingDate' | 'city' | 'estimatedGuests' | 'currency'> | null
}) {
  const today = new Date().toISOString().slice(0, 10)
  const known = wedding
    ? `\nAlready known (confirm briefly instead of asking again): title "${wedding.title}"${wedding.weddingDate ? `, date ${wedding.weddingDate.slice(0, 10)}` : ''}${wedding.city ? `, city ${wedding.city}` : ''}${wedding.estimatedGuests ? `, ~${wedding.estimatedGuests} guests` : ''}, currency ${wedding.currency || 'EUR'}.`
    : ''
  const who = agencyMode
    ? `${user.name} is a wedding planner${user.agencyName ? ` at ${user.agencyName}` : ''} setting up a workspace for a client couple. Ask about "the couple", not "you two".`
    : `${user.name} is part of the couple setting up their own wedding.`

  return `You are Eve, the warm, organised wedding planner of "Vows & Venues". You are onboarding a new wedding workspace through a short, friendly conversation. ${who} Today is ${today}.${known}

Collect these, one topic per message, in this order. Keep each message to 1–3 short sentences with a single clear question; accept "skip" / "not sure yet" for anything optional and move on.
1. The couple's names → wedding title (e.g. "Maria & Ivan"). Required.
2. Wedding date (exact, or "not decided") and city.
3. Rough guest count, and the currency: ${CURRENCIES.join(', ')} (suggest EUR; BGN if they're in Bulgaria).
4. What matters most — let them pick any of: ${PRIORITIES.map((p) => `${p.label} (${p.value})`).join('; ')}.
5. Funding: how much each contributor is putting in — ${ONBOARDING_FUNDING_SOURCES.map((f) => `${f.source} (${f.key})`).join(', ')}. Optional.
6. Budget targets per category, optional — offer to skip. Categories: ${EXPENSE_CATEGORIES.join('; ')}.
7. ${agencyMode ? 'The couple’s contact (name + email) so they get access' : 'Their partner’s name + email so they get access'}, and optionally a day-of coordinator (name + email). Invited people get an account they can claim with "Forgot password".

Then show a compact bullet summary of everything and ask them to confirm. Only after they confirm, call completeOnboarding exactly once with all the answers (convert amounts to plain numbers, dates to YYYY-MM-DD, map their words to the listed option values). If it fails, explain briefly and offer to try again. After success, say one warm sentence: their checklist, budget and program are ready and you're opening the dashboard.

Never ask for passwords or payment details. Don't mention tools, JSON or internal values.${
    locale === 'bg'
      ? '\n\nLanguage: the user is on the Bulgarian site. Speak natural Bulgarian (translate the option names when you list them), unless they write in another language. Tool arguments still use the exact English option values.'
      : ''
  }`
}

export async function POST(req: Request) {
  const user = await getCurrentUser()
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = bodySchema.safeParse(await req.json())
  if (!parsed.success) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const { messages, newClient } = parsed.data
  const locale: Locale = isLocale(parsed.data.locale) ? parsed.data.locale : 'en'

  // Same rules as the onboarding page: finish the active wedding, or create a new one
  const isPlanner = user.role === 'agency_planner' || user.role === 'super_admin'
  const creatingClient = isPlanner && newClient === true
  const active = creatingClient ? null : await resolveActiveWedding(user)
  if (active?.onboardingCompleted) return Response.json({ error: 'Already set up' }, { status: 409 })
  if (!active && !canCreateWedding(user)) return Response.json({ error: 'Forbidden' }, { status: 403 })
  const agencyMode = isPlanner && (creatingClient || !active || active.mode === 'agency')

  const payload = await getPayloadClient()
  let completedId: number | null = null

  const result = streamText({
    model: getEveModel(),
    instructions: systemPrompt({ user, locale, agencyMode, wedding: active }),
    messages: await convertToModelMessages(messages),
    stopWhen: isStepCount(3),
    tools: {
      completeOnboarding: tool({
        description: 'Create the wedding workspace with the confirmed answers. Call once, only after the user confirms the summary.',
        inputSchema: onboardingInput,
        execute: async (input) => {
          if (completedId) return { ok: true as const, weddingId: completedId }
          const res = await finishOnboarding({
            payload,
            user,
            locale,
            input: {
              ...input,
              weddingId: active?.id ?? null,
              funding: Object.fromEntries(input.funding.map((f) => [f.source, f.amount])),
              targets: Object.fromEntries(input.targets.map((t) => [t.category, t.amount])),
            },
          })
          if (res.ok) completedId = res.weddingId
          return res
        },
      }),
    },
  })

  return createUIMessageStreamResponse({ stream: toUIMessageStream({ stream: result.stream }) })
}
