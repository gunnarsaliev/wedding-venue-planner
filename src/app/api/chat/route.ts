import { createMCPClient, type MCPClient } from '@ai-sdk/mcp'
import {
  convertToModelMessages,
  createIdGenerator,
  createUIMessageStreamResponse,
  isStepCount,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from 'ai'
import { cookies } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'
import { z } from 'zod'

import config from '@payload-config'
import { isLocale, type Locale } from '@/i18n/locales'
import { appUser, canAccessWedding, getAllowedWeddingIds, isSuperAdmin } from '@/access/workspaceAccess'
import { getEveModel } from '@/lib/ai/model'
import { recentContext } from '@/lib/chat/logic'
import { chatWedding, saveQuestion, saveReply } from '@/lib/chat/service'
import { ACTIVE_WEDDING_COOKIE } from '@/lib/session'
import { WEDDING_ID_HEADER } from '@/mcp/weddingTools'
import type { User, Wedding } from '@/payload-types'

export const maxDuration = 60

const bodySchema = z.object({
  id: z.uuid(),
  /** Only the new message: the rest of the conversation is read from the database. */
  message: z.object({
    id: z.string().min(1).max(100),
    role: z.literal('user'),
    parts: z.array(z.object({ type: z.literal('text'), text: z.string().max(20_000) })).min(1).max(10),
  }),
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
- Before answering anything about this wedding's budget, funding, venues, guests, tasks, timeline, seating or gift list, read live data with your tools. Never guess numbers.
- Seating: use getSeating before suggesting changes. For "suggest/create a seating plan", use autoArrangeSeating (mode fill unless the user clearly wants to start over; ask before mode all). If there are 3 or more children and the user hasn't said, ask whether they sit with their families or at a kids' table. Mention guests who could not be seated and any rule conflicts.
- Gift list: use getGiftList before changing it. Guests reserve items and pledge to money funds; no payments go through the app. In surprise mode you don't know who reserved what, so never guess.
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

  const text = body.message.parts.map((p) => p.text).join('\n').trim()
  if (!text) return Response.json({ error: 'Invalid request' }, { status: 400 })

  // A saved chat stays with its wedding; a new one uses: explicit id → remembered cookie → first allowed
  const existing = await chatWedding(payload, user, body.id)
  if (existing.taken) return Response.json({ error: 'Chat not found' }, { status: 404 })
  if (existing.weddingId !== null && !(await canAccessWedding(payload, user, existing.weddingId))) {
    return Response.json({ error: 'Chat not found' }, { status: 404 })
  }
  const cookieStore = await cookies()
  const candidates = [existing.weddingId, body.weddingId, cookieStore.get(ACTIVE_WEDDING_COOKIE)?.value].filter((v) => v != null && v !== '')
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

  // Saved first, so the question is never lost if something below fails
  const question: UIMessage = { id: body.message.id, role: 'user', parts: body.message.parts }
  const messages = await saveQuestion(payload, user, { chatId: body.id, weddingId, message: question, text })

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
          // Payload only accepts the login cookie from its own origin once NEXT_PUBLIC_SERVER_URL is set
          origin: new URL(origin).origin,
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
    messages: await convertToModelMessages(recentContext(messages), { ignoreIncompleteToolCalls: true }),
    tools,
    stopWhen: isStepCount(6),
    onEnd: async () => {
      await mcp.close()
    },
    onError: async () => {
      await mcp.close()
    },
  })

  const stream = toUIMessageStream({
    stream: result.stream,
    originalMessages: messages,
    generateMessageId: createIdGenerator({ prefix: 'eve', size: 16 }),
    onEnd: async ({ responseMessage }) => {
      try {
        await saveReply(payload, { chatId: body.id, questionId: question.id, reply: responseMessage })
      } catch (error) {
        console.error('Eve: could not save the reply', error)
      }
    },
  })
  // Read a second copy to the end here, so the reply is saved in full even if the user leaves the page
  const [toBrowser, toKeep] = stream.tee()
  after(
    (async () => {
      const reader = toKeep.getReader()
      while (!(await reader.read()).done);
    })().catch((error) => console.error('Eve: reply ended early', error)),
  )
  return createUIMessageStreamResponse({ stream: toBrowser })
}
