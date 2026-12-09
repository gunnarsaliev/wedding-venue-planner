import { describe, expect, it } from 'vitest'

import bg from '../../messages/bg.json'
import en from '../../messages/en.json'

type Tree = { [key: string]: string | Tree }

/** Flattens nested messages into `Namespace.key.sub` → value. */
function flatten(tree: Tree, prefix = ''): Record<string, string> {
  return Object.entries(tree).reduce<Record<string, string>>((acc, [key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key
    return typeof value === 'string' ? { ...acc, [path]: value } : { ...acc, ...flatten(value, path) }
  }, {})
}

/** ICU argument names in a message, e.g. `{count, plural, …}` → `count` (plural branch bodies like `one {…}` are skipped). */
const args = (message: string) =>
  new Set([...message.matchAll(/(?<!(?:zero|one|two|few|many|other|=\d+)\s*)\{\s*(\w+)\s*[,}]/g)].map((m) => m[1]))

describe('translations', () => {
  const enFlat = flatten(en as Tree)
  const bgFlat = flatten(bg as Tree)

  it('Bulgarian has exactly the same keys as English', () => {
    expect(Object.keys(bgFlat).sort()).toEqual(Object.keys(enFlat).sort())
  })

  it('no message is empty', () => {
    for (const [key, value] of Object.entries({ ...enFlat, ...bgFlat })) expect(value.trim(), key).not.toBe('')
  })

  it('every message uses the same placeholders in both languages', () => {
    for (const [key, value] of Object.entries(enFlat)) {
      expect([...args(bgFlat[key] ?? '')].sort(), key).toEqual([...args(value)].sort())
    }
  })
})
