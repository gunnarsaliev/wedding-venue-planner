/** Floor-plan coordinate space (units ≈ centimetres in a 16 × 10 m room). */
export const ROOM_W = 1600
export const ROOM_H = 1000

export const TABLE_SHAPES = ['round', 'long', 'square'] as const
export type TableShape = (typeof TABLE_SHAPES)[number]

export const DEFAULT_SEATS: Record<TableShape, number> = { round: 8, long: 12, square: 4 }
export const MAX_SEATS = 40

/** Table footprint in room units, for drawing and keeping tables inside the room. */
export function tableSize(shape: TableShape, seats: number) {
  if (shape === 'round') {
    const d = Math.min(320, 150 + Math.max(0, seats - 6) * 16)
    return { w: d, h: d }
  }
  if (shape === 'square') {
    const s = Math.min(300, 130 + Math.max(0, seats - 4) * 18)
    return { w: s, h: s }
  }
  // Long table: seats split along both long sides
  return { w: Math.min(ROOM_W - 80, 90 + Math.ceil(seats / 2) * 72), h: 110 }
}

export const RULE_TYPES = ['together', 'apart'] as const
