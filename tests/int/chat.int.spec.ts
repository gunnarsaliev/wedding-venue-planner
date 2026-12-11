import type { UIMessage } from 'ai'
import { describe, expect, it } from 'vitest'

import { chatTitle, recentContext, TITLE_LENGTH, withReply, withUserMessage } from '@/lib/chat/logic'

const msg = (id: string, role: 'user' | 'assistant', text = id): UIMessage => ({ id, role, parts: [{ type: 'text', text }] })
const ids = (messages: UIMessage[]) => messages.map((m) => m.id)

describe('chatTitle', () => {
  it('uses the first message on one line', () => {
    expect(chatTitle('  Compare\n our   venues ')).toBe('Compare our venues')
  })
  it('cuts long messages at a word', () => {
    const title = chatTitle('Please help me compare all of our shortlisted venues by corkage and room price')
    expect(title.length).toBeLessThanOrEqual(TITLE_LENGTH + 1)
    expect(title).toMatch(/venues by…$/)
  })
  it('handles one very long word', () => {
    expect(chatTitle('a'.repeat(200))).toBe(`${'a'.repeat(TITLE_LENGTH)}…`)
  })
})

describe('saving a conversation', () => {
  it('adds a message once, even when it is sent again', () => {
    const first = withUserMessage([], msg('u1', 'user'))
    expect(ids(withUserMessage(first, msg('u1', 'user')))).toEqual(['u1'])
    expect(ids(withUserMessage([...first, msg('a1', 'assistant')], msg('u2', 'user')))).toEqual(['u1', 'a1', 'u2'])
  })
  it('puts a late reply after the question it answers', () => {
    const moved = [msg('u1', 'user'), msg('u2', 'user')]
    expect(ids(withReply(moved, 'u1', msg('a1', 'assistant')))).toEqual(['u1', 'a1', 'u2'])
  })
  it('ignores empty replies and replies to a question that is gone', () => {
    expect(ids(withReply([msg('u1', 'user')], 'u1', { id: 'a', role: 'assistant', parts: [] }))).toEqual(['u1'])
    expect(ids(withReply([msg('u1', 'user')], 'gone', msg('a1', 'assistant')))).toEqual(['u1'])
  })
  it('gives Eve the latest messages, starting with a question', () => {
    const long = Array.from({ length: 10 }, (_, i) => [msg(`u${i}`, 'user'), msg(`a${i}`, 'assistant')]).flat()
    expect(ids(recentContext([...long, msg('u10', 'user')], 4))).toEqual(['u9', 'a9', 'u10'])
  })
})
