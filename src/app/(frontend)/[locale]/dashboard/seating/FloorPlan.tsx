'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useTranslations } from 'next-intl'
import { useRef, useState } from 'react'

import { seatsNeeded } from '@/lib/seating/arrange'
import { ROOM_H, ROOM_W, tableSize, type TableShape } from '@/lib/seating/constants'
import type { PlannerGuest, PlannerTable } from '@/lib/seating/service'

export const GUEST_DRAG_TYPE = 'application/x-wedding-guests'

export const SIDE_STYLE: Record<string, string> = {
  "Bride's Side": 'border-gold/60 bg-gold/15 text-gold',
  "Groom's Side": 'border-sage/60 bg-sage/15 text-sage-dark',
  Mutual: 'border-charcoal/25 bg-linen text-charcoal',
}
const DEFAULT_SIDE = 'border-charcoal/20 bg-white text-charcoal'

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

/** Seat centres around a table, in % of the table's own box. */
function seatPositions(shape: TableShape, seats: number, w: number, h: number) {
  const gap = 30 // room units from table edge to seat centre
  const out: { left: number; top: number }[] = []
  if (shape === 'round') {
    for (let i = 0; i < seats; i++) {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / seats
      out.push({ left: 50 + Math.cos(a) * (50 + (gap / w) * 100), top: 50 + Math.sin(a) * (50 + (gap / h) * 100) })
    }
    return out
  }
  if (shape === 'long') {
    const top = Math.ceil(seats / 2)
    const bottom = seats - top
    for (let i = 0; i < top; i++) out.push({ left: ((i + 0.5) / top) * 100, top: -(gap / h) * 100 })
    for (let i = 0; i < bottom; i++) out.push({ left: ((i + 0.5) / bottom) * 100, top: 100 + (gap / h) * 100 })
    return out
  }
  // Square: fill sides in turn (top, right, bottom, left)
  const sides = [0, 0, 0, 0]
  for (let i = 0; i < seats; i++) sides[i % 4]++
  sides.forEach((count, side) => {
    for (let i = 0; i < count; i++) {
      const f = ((i + 0.5) / Math.max(count, 1)) * 100
      const off = (gap / w) * 100
      if (side === 0) out.push({ left: f, top: -off })
      if (side === 1) out.push({ left: 100 + off, top: f })
      if (side === 2) out.push({ left: 100 - f, top: 100 + off })
      if (side === 3) out.push({ left: -off, top: 100 - f })
    }
  })
  return out
}

type Props = {
  tables: PlannerTable[]
  guests: PlannerGuest[]
  selectedTableId: number | null
  picking: boolean
  troubledTables: Set<number>
  onSelectTable: (id: number) => void
  onMoveTable: (id: number, x: number, y: number, commit: boolean) => void
  onDropGuests: (ids: number[], tableId: number) => void
  onPickGuest: (id: number) => void
}

export function readDraggedGuests(e: React.DragEvent): number[] {
  try {
    const raw = JSON.parse(e.dataTransfer.getData(GUEST_DRAG_TYPE) || '[]')
    return Array.isArray(raw) ? raw.filter((n): n is number => typeof n === 'number') : []
  } catch {
    return []
  }
}

/** The room: tables positioned in room units, scaled to the container. */
export function FloorPlan(props: Props) {
  const t = useTranslations('Seating')
  const canvas = useRef<HTMLDivElement>(null)

  return (
    <div className="overflow-x-auto border border-linen bg-paper">
      <div
        ref={canvas}
        role="group"
        aria-label={t('canvas')}
        className="@container relative aspect-[16/10] min-w-[720px] touch-none select-none"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgb(224 214 198 / 0.45) 1px, transparent 1px), linear-gradient(to bottom, rgb(224 214 198 / 0.45) 1px, transparent 1px)',
          backgroundSize: `${(100 / ROOM_W) * 100}% ${(100 / ROOM_H) * 100}%`,
        }}
      >
        {props.tables.length === 0 && (
          <p className="absolute inset-0 flex items-center justify-center px-6 text-center font-serif text-lg text-charcoal/60 italic">{t('emptyRoom')}</p>
        )}
        <AnimatePresence>
          {props.tables.map((table) => (
            <TableNode key={table.id} table={table} canvas={canvas} {...props} />
          ))}
        </AnimatePresence>
      </div>
    </div>
  )
}

function TableNode({
  table,
  canvas,
  guests,
  selectedTableId,
  picking,
  troubledTables,
  onSelectTable,
  onMoveTable,
  onDropGuests,
  onPickGuest,
}: Props & { table: PlannerTable; canvas: React.RefObject<HTMLDivElement | null> }) {
  const t = useTranslations('Seating')
  const [dragOver, setDragOver] = useState(false)
  const drag = useRef<{ startX: number; startY: number; x: number; y: number; moved: boolean; scale: number } | null>(null)

  const { w, h } = tableSize(table.shape, table.seats)
  const seated = guests.filter((g) => g.tableId === table.id && g.rsvp !== 'Declined')
  const withSeat = seated.filter((g) => seatsNeeded(g) > 0)
  const used = withSeat.length
  const over = used > table.seats
  const selected = selectedTableId === table.id
  const troubled = troubledTables.has(table.id)
  const positions = seatPositions(table.shape, Math.max(table.seats, used), w, h)

  const clamp = (x: number, y: number) => ({
    x: Math.min(ROOM_W - w / 2, Math.max(w / 2, x)),
    y: Math.min(ROOM_H - h / 2, Math.max(h / 2, y)),
  })

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    const rect = canvas.current?.getBoundingClientRect()
    if (!rect) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { startX: e.clientX, startY: e.clientY, x: table.x, y: table.y, moved: false, scale: ROOM_W / rect.width }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (!d.moved && Math.hypot(dx, dy) < 4) return
    d.moved = true
    const next = clamp(d.x + dx * d.scale, d.y + dy * d.scale)
    onMoveTable(table.id, next.x, next.y, false)
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (d.moved) {
      const next = clamp(d.x + (e.clientX - d.startX) * d.scale, d.y + (e.clientY - d.startY) * d.scale)
      onMoveTable(table.id, next.x, next.y, true)
    } else {
      onSelectTable(table.id)
    }
  }
  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = e.shiftKey ? 50 : 10
    const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
    if (delta) {
      e.preventDefault()
      const next = clamp(table.x + delta[0], table.y + delta[1])
      onMoveTable(table.id, next.x, next.y, true)
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onSelectTable(table.id)
    }
  }

  const ring = over ? 'ring-2 ring-red-700/70' : troubled ? 'ring-2 ring-amber-600/70' : selected ? 'ring-2 ring-gold' : ''

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.6 }}
      transition={{ type: 'spring', stiffness: 380, damping: 26 }}
      className="absolute"
      style={{
        left: `${(table.x / ROOM_W) * 100}%`,
        top: `${(table.y / ROOM_H) * 100}%`,
        width: `${(w / ROOM_W) * 100}%`,
        height: `${(h / ROOM_H) * 100}%`,
        translate: '-50% -50%',
        zIndex: selected ? 20 : dragOver ? 15 : 10,
      }}
    >
      <div className="relative size-full" style={{ rotate: `${table.rotation}deg` }}>
        {/* The table itself: move it, select it, or drop guests on it */}
        <div
          role="button"
          tabIndex={0}
          aria-pressed={selected}
          aria-label={`${t('tableLabel', { name: table.name, used, seats: table.seats })}. ${t('dragTable')}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (drag.current = null)}
          onKeyDown={onKeyDown}
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes(GUEST_DRAG_TYPE)) {
              e.preventDefault()
              setDragOver(true)
            }
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragOver(false)
            const ids = readDraggedGuests(e)
            if (ids.length) onDropGuests(ids, table.id)
          }}
          className={`absolute inset-0 flex cursor-grab flex-col items-center justify-center border border-charcoal/15 bg-white text-center shadow-[0_6px_20px_-12px_rgba(44,42,41,0.5)] transition-[box-shadow,background-color] outline-none focus-visible:ring-2 focus-visible:ring-sage active:cursor-grabbing ${
            table.shape === 'round' ? 'rounded-full' : 'rounded-md'
          } ${ring} ${dragOver ? 'bg-gold/10' : ''} ${picking ? 'cursor-copy hover:bg-gold/10' : ''}`}
        >
          <span className="pointer-events-none flex flex-col items-center" style={{ rotate: `${-table.rotation}deg` }}>
            <span className="max-w-full truncate px-1 font-serif leading-tight" style={{ fontSize: 'clamp(9px, 1.05cqw, 15px)' }}>
              {table.name}
            </span>
            <span className={`tabular-nums ${over ? 'text-red-800' : 'text-charcoal/60'}`} style={{ fontSize: 'clamp(8px, 0.8cqw, 12px)' }}>
              {t('seatsUsed', { used, seats: table.seats })}
            </span>
          </span>
        </div>

        {/* Seats */}
        {positions.map((pos, i) => {
          const guest = withSeat[i]
          const extra = i >= table.seats
          return (
            <motion.span
              key={guest ? `g${guest.id}` : `s${i}`}
              initial={guest ? { scale: 0 } : false}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 22 }}
              className="absolute"
              style={{
                left: `${pos.left}%`,
                top: `${pos.top}%`,
                width: `${(40 / w) * 100}%`,
                height: `${(40 / h) * 100}%`,
                translate: '-50% -50%',
              }}
            >
              {guest ? (
                <button
                  type="button"
                  draggable
                  title={guest.name}
                  aria-label={guest.name}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (picking) onSelectTable(table.id)
                    else onPickGuest(guest.id)
                  }}
                  onDragStart={(e) => {
                    e.dataTransfer.setData(GUEST_DRAG_TYPE, JSON.stringify([guest.id]))
                    e.dataTransfer.effectAllowed = 'move'
                  }}
                  className={`flex size-full items-center justify-center rounded-full border font-medium transition-transform hover:scale-110 ${SIDE_STYLE[guest.side ?? ''] ?? DEFAULT_SIDE} ${
                    guest.rsvp === 'Pending' ? 'border-dashed' : ''
                  } ${extra ? 'ring-2 ring-red-700/70' : ''}`}
                  style={{ fontSize: 'clamp(7px, 0.8cqw, 12px)', rotate: `${-table.rotation}deg` }}
                >
                  {initials(guest.name)}
                </button>
              ) : (
                <span
                  aria-hidden="true"
                  title={t('seatEmpty')}
                  className="block size-full rounded-full border border-dashed border-charcoal/25 bg-ivory/80"
                />
              )}
            </motion.span>
          )
        })}
      </div>
    </motion.div>
  )
}
