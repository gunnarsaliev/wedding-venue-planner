/** Normalise a Payload relationship value (ID or populated doc) to its ID. */
export function relId(value: unknown): number | null {
  if (value == null) return null
  if (typeof value === 'number') return value
  if (typeof value === 'string') return Number(value) || null
  if (typeof value === 'object' && 'id' in value) return relId((value as { id: unknown }).id)
  return null
}

export function relIds(values: unknown): number[] {
  if (!Array.isArray(values)) return []
  return values.map(relId).filter((v): v is number => v !== null)
}
