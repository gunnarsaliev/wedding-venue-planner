import { convertToModelMessages, createUIMessageStreamResponse, isStepCount, streamText, tool, toUIMessageStream, type UIMessage } from 'ai'
import { z } from 'zod'

import { isLocale, type Locale } from '@/i18n/locales'
import { getEveModel } from '@/lib/ai/model'
import { CURRENCIES, EXPENSE_CATEGORIES, ONBOARDING_FUNDING_SOURCES, PRIORITIES } from '@/lib/constants'
import { askTools } from '@/lib/onboarding/chatTools'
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

Collect these in order. For each step write ONE short, warm lead-in sentence (no question list, no bullet options in text) and call the matching interactive tool; the user answers by tapping. Call at most one ask tool per message, then stop and wait for its result. A result with "typed" means they answered in their own words instead — interpret it. "skipped" means move on.
1. The couple's names → wedding title (e.g. "Maria & Ivan"). Required. (Already asked in the greeting; just read their reply.)
2. Wedding date → askDate (allowUndecided: true). Then the city: ask in plain text (no tool), one sentence.
3. Rough guest count → askNumber (min 10, max 500, step 5, suggested 100, presets like 50/80/120/200).
   Then currency → askChoice (multiple: false) with ${CURRENCIES.join(', ')} as values (suggest BGN first if they're in Bulgaria, else EUR).
4. What matters most → askChoice (multiple: true, allowSkip: true) with exactly these values: ${PRIORITIES.map((p) => `${p.value} = ${p.label} (${p.hint})`).join('; ')}. Translate labels/hints to the user's language.
5. Funding → askAmounts (allowSkip: true) with fields keyed ${ONBOARDING_FUNDING_SOURCES.map((f) => `${f.key} = ${f.source}`).join(', ')}.
6. Budget targets → first askChoice (multiple: false) "set targets now?" yes/no; if yes, askAmounts with keys = these exact categories: ${EXPENSE_CATEGORIES.join('; ')}.
7. ${agencyMode ? 'The couple’s contact' : 'Their partner'} → askContact (allowSkip: true), so they get access. Then optionally a day-of coordinator → askContact (allowSkip: true). People who already have an account join right away; for anyone else, the private invite link is on the Team page once setup is done.

Then call confirmSummary with every answer as label/value rows (in the user's language, amounts formatted with currency). If confirmed, call completeOnboarding exactly once with all the answers (amounts as plain numbers, dates as YYYY-MM-DD, option values exactly as listed). If they want changes, ask what to change, re-ask only that, then confirmSummary again. If completeOnboarding fails, explain briefly and offer to try again. After success, say one warm sentence: their checklist, budget and program are ready and you're opening the dashboard.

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
    stopWhen: isStepCount(4),
    tools: {
      ...askTools,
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
