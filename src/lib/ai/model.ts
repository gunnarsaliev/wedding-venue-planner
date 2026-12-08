import 'server-only'

import { createGoogleGenerativeAI } from '@ai-sdk/google'
import { createOpenAI } from '@ai-sdk/openai'
import type { LanguageModel } from 'ai'

/**
 * Picks the model for Eve:
 *  1. OPENAI_API_KEY → OpenAI directly
 *  2. GOOGLE_GENERATIVE_AI_API_KEY → Google directly
 *  3. otherwise the Vercel AI Gateway (AI_GATEWAY_API_KEY locally, OIDC on Vercel)
 * Override the model id with AI_MODEL.
 */
export function getEveModel(): LanguageModel {
  const override = process.env.AI_MODEL
  if (process.env.OPENAI_API_KEY) {
    return createOpenAI({ apiKey: process.env.OPENAI_API_KEY })(override || 'gpt-6.2-astra')
  }
  if (process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    return createGoogleGenerativeAI({ apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY })(override || 'gemini-3.8-flash')
  }
  return override || 'openai/gpt-5.2'
}
