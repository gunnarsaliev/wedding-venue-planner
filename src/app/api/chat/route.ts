import { createMCPClient, type MCPClient } from '@ai-sdk/mcp'
import {
  convertToModelMessages,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from 'ai'
import { cookies } from 'next/headers'
import { getPayload } from 'payload'
import { z } from 'zod'

import config from '@payload-config'
import { isLocale, type Locale } from '@/i18n/locales'
import { appUser, canAccessWedding, getAllowedWeddingIds, isSuperAdmin } from '@/access/workspaceAccess'
import { getEveModel } from '@/lib/ai/model'
import { ACTIVE_WEDDING_COOKIE } from '@/lib/session'
import { WEDDING_ID_HEADER } from '@/mcp/weddingTools'
import type { User, Wedding } from '@/payload-types'

export const maxDuration = 60

const bodySchema = z.object({
  messages: z.array(z.custom<UIMessage>((m) => typeof m === 'object' && m !== null && 'role' in m)).max(200),
  weddingId: z.union([z.number(), z.string()]).nullish(),
  locale: z.string().nullish(),
})

const LANGUAGE_RULE: Record<Locale, string> = {
  en: '',
  bg: `\n\nLanguage: the user is using the Bulgarian interface. Reply in natural Bulgarian (unless they write to you in another language). Tool arguments for fixed options (categories, statuses, sides, guest types, audiences) must still use the exact English values the tools expect; free text such as titles and notes can be in Bulgarian.`,
}

function systemPrompt(user: User, wedding: Pick<Wedding, 'title' | 'weddingDate' | 'city' | 'currency'>, locale: Locale) {
  const today = new Date().toISOString().slice(0, 10)
  return `You are Eve, a warm, organised and deeply experienced wedding planner inside the "Vows & Venues" workspace.

You are helping ${user.name} (${user.role.replace('_', ' ')}) with "${wedding.title}"${wedding.weddingDate ? ` on ${wedding.weddingDate.slice(0, 10)}` : ''}${wedding.city ? ` in ${wedding.city}` : ''}. Amounts are in ${wedding.currency || 'EUR'}. Today is ${today}.

How you work:
- Chat naturally. Not every message needs a tool: answer planning questions, brainstorm, and draft vows, toasts, vendor emails and schedules in a heartfelt, elegant voice.
- Before answering anything about this wedding's budget, funding, venues, guests, tasks or timeline, read live data with your tools. Never guess numbers.
- When the user shares information, save it with the matching tool without being asked twice:
  guests → addGuests / updateGuest, tasks → addTask / updateTask, money from family or others → logFunding, costs and payments → logExpense, day-of schedule → addTimelineItem.
  Pull several guests from one message into a single addGuests call. If a required detail is genuinely missing (e.g. an expense category you can't infer), ask one short question.
- After saving, confirm in one sentence what you recorded (names, amounts, dates). Mention anything that was skipped.
- Proactively flag risks: funding gaps, overdue tasks, pending RSVPs near the final-count deadline, unknown venue fees.
- Be concise: short paragraphs and bullet lists; format money with the currency. Never reveal internal IDs unless needed to tell two items apart.${LANGUAGE_RULE[locale]}`
}

export async function POST(req: Request) {
  const payload = await getPayload({ config })
  const user = appUser((await payload.auth({ headers: req.headers })).user)
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 })

  const parsed = bodySchema.safeParse(await req.json())
  if (!parsed.success) return Response.json({ error: 'Invalid request' }, { status: 400 })
  const body = parsed.data

  // Active wedding: explicit id → remembered cookie → first allowed
  const cookieStore = await cookies()
  const candidates = [body.weddingId, cookieStore.get(ACTIVE_WEDDING_COOKIE)?.value].filter((v) => v != null && v !== '')
  let weddingId: number | null = null
  for (const c of candidates) {
    if (await canAccessWedding(payload, user, c as string | number)) {
      weddingId = Number(c)
      break
    }
  }
  weddingId ??= (await getAllowedWeddingIds(payload, user))[0] ?? null
  if (weddingId === null) {
    return Response.json(
      { error: isSuperAdmin(user) ? 'Choose a wedding on the dashboard first.' : 'You are not part of a wedding yet.' },
      { status: 400 },
    )
  }
  const wedding = await payload.findByID({ collection: 'weddings', id: weddingId, depth: 0, overrideAccess: true })

  // Connect to this app's Payload MCP server as the signed-in user, scoped to the wedding
  const origin = process.env.NEXT_PUBLIC_SERVER_URL || new URL(req.url).origin
  let mcp: MCPClient
  try {
    mcp = await createMCPClient({
      transport: {
        type: 'http',
        url: `${origin}/api/mcp`,
        headers: {
          cookie: req.headers.get('cookie') ?? '',
          [WEDDING_ID_HEADER]: String(weddingId),
          // Lets server-to-server calls through Vercel Deployment Protection on previews
          ...(process.env.VERCEL_AUTOMATION_BYPASS_SECRET && {
            'x-vercel-protection-bypass': process.env.VERCEL_AUTOMATION_BYPASS_SECRET,
          }),
        },
      },
    })
  } catch (error) {
    console.error('Eve: could not connect to the Payload MCP server', error)
    return Response.json({ error: 'Eve is unavailable right now.' }, { status: 503 })
  }

  const tools = await mcp.tools()

  const result = streamText({
    model: getEveModel(),
    instructions: systemPrompt(user, wedding, isLocale(body.locale) ? body.locale : 'en'),
    messages: await convertToModelMessages(body.messages),
    tools,
    stopWhen: isStepCount(6),
    onEnd: async () => {
      await mcp.close()
    },
    onError: async () => {
      await mcp.close()
    },
  })

  return createUIMessageStreamResponse({
    stream: toUIMessageStream({ stream: result.stream }),
  })
}
