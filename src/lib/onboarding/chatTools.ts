import { z } from 'zod'

/**
 * Interactive "ask" tools for the onboarding chat. They have no server
 * `execute`: the browser renders each call as a widget (chips, date picker,
 * stepper…) and answers it with `addToolOutput`. Shared by the API route
 * (input schemas for the model) and the widgets (types).
 *
 * Every output carries `display`: the answer as the user would phrase it,
 * shown as their chat bubble and read by the model.
 */

const option = z.object({
  value: z.string().describe('Stable value; for fixed lists use the exact listed option value'),
  label: z.string().describe('Short label in the user’s language'),
  hint: z.string().optional().describe('Optional few-word hint'),
})

export const askChoiceInput = z.object({
  question: z.string().describe('Short question shown above the options'),
  options: z.array(option).min(2).max(12),
  multiple: z.boolean().describe('true = pick any number (multi-select); false = pick one'),
  allowSkip: z.boolean().describe('Show a "skip" button'),
})

export const askDateInput = z.object({
  question: z.string(),
  allowUndecided: z.boolean().describe('Offer "not decided yet"'),
})

export const askNumberInput = z.object({
  question: z.string(),
  min: z.number().int(),
  max: z.number().int(),
  step: z.number().int().min(1),
  suggested: z.number().int().describe('Starting value'),
  unit: z.string().describe('Unit label in the user’s language, e.g. "guests"'),
  presets: z.array(z.number().int()).max(5).describe('Quick-pick values; can be empty'),
})

export const askAmountsInput = z.object({
  question: z.string(),
  currency: z.string().describe('ISO code, e.g. EUR'),
  fields: z
    .array(z.object({ key: z.string().describe('Exact key/category value'), label: z.string() }))
    .min(1)
    .max(12),
  allowSkip: z.boolean(),
})

export const askContactInput = z.object({
  question: z.string(),
  allowSkip: z.boolean(),
})

export const confirmSummaryInput = z.object({
  title: z.string().describe('e.g. "Here’s your wedding"'),
  items: z.array(z.object({ label: z.string(), value: z.string() })).min(1).max(16),
})

export type AskChoiceInput = z.infer<typeof askChoiceInput>
export type AskDateInput = z.infer<typeof askDateInput>
export type AskNumberInput = z.infer<typeof askNumberInput>
export type AskAmountsInput = z.infer<typeof askAmountsInput>
export type AskContactInput = z.infer<typeof askContactInput>
export type ConfirmSummaryInput = z.infer<typeof confirmSummaryInput>

export type AskOutput =
  | { display: string; skipped: true }
  | { display: string; typed: string } // answered by typing in the chat box instead
  | { display: string; selected: string[] }
  | { display: string; date: string | null }
  | { display: string; value: number }
  | { display: string; amounts: Record<string, number> }
  | { display: string; name: string; email: string }
  | { display: string; confirmed: boolean }

/** Client-answered tool definitions (no `execute`). */
export const askTools = {
  askChoice: {
    description:
      'Show tappable options. Use for priorities (multiple: true), currency, yes/no and any question with a known set of answers.',
    inputSchema: askChoiceInput,
  },
  askDate: { description: 'Show a date picker for the wedding date.', inputSchema: askDateInput },
  askNumber: { description: 'Show a number stepper, e.g. for the guest count.', inputSchema: askNumberInput },
  askAmounts: {
    description: 'Show labelled money fields with a live total, e.g. funding per contributor or budget per category.',
    inputSchema: askAmountsInput,
  },
  askContact: { description: 'Show a name + email card, e.g. for the partner or coordinator.', inputSchema: askContactInput },
  confirmSummary: {
    description: 'Show the collected answers as a summary card with Confirm / Change buttons. Call before completeOnboarding.',
    inputSchema: confirmSummaryInput,
  },
} as const

export type AskToolName = keyof typeof askTools
export const ASK_TOOL_NAMES = Object.keys(askTools) as AskToolName[]
