'use client'

import { cn } from 'cn'
import { AnimatePresence, motion } from 'motion/react'
import { useState, type CSSProperties, type ReactNode } from 'react'

import { Icon, type IconName } from '@/components/ui/Icon'

/**
 * A schedule table: name, people and status columns, then a timeline column
 * that draws each row as a bar across the months, with a today line and the
 * dates on hover or focus. Adapted from shadcnblocks "project-list6", styled
 * for the app and fed real rows.
 *
 * `expanded` drops the name, people and status columns: the timeline takes
 * the full width and each row's name is written on (or beside) its bar.
 *
 * Days are yyyy-mm-dd strings, read as UTC calendar days.
 */

export type ScheduleStatus = 'planned' | 'active' | 'done' | 'late'

export type ScheduleRow = {
  id: string | number
  name: string
  /** Shown right after the name in the name column (e.g. an info tooltip). */
  nameExtra?: ReactNode
  /** Small line under the name (category, phase…). */
  meta?: ReactNode
  /** People cell (avatars, names). */
  people?: ReactNode
  status: ScheduleStatus
  statusLabel: string
  /** Bar from `start` to `end` (inclusive); no bar when `end` is missing. */
  start: string | null
  end: string | null
  onSelect?: () => void
}

export type ScheduleMarker = { day: string; label: string; icon?: IconName; tone: 'today' | 'gold' }

export type ScheduleLabels = {
  item: string
  people: string
  status: string
  noDates: string
  duration: (days: number) => string
}

const DAY = 86_400_000

const parse = (value: string) => {
  const [year, month, day] = value.split('-').map(Number)
  return Date.UTC(year, month - 1, day)
}

const STATUS_DOT: Record<ScheduleStatus, string> = {
  planned: 'border border-charcoal/45',
  active: 'bg-gold',
  done: 'bg-sage',
  late: 'bg-red-800',
}

const STATUS_BAR: Record<ScheduleStatus, string> = {
  planned: 'border border-dashed border-charcoal/45 bg-linen',
  active: 'bg-gold',
  done: 'bg-sage/45',
  late: 'bg-red-800/80',
}

/** Text on a bar, readable on its fill. */
const STATUS_TEXT: Record<ScheduleStatus, string> = {
  planned: 'text-charcoal',
  active: 'text-charcoal',
  done: 'text-charcoal/80',
  late: 'text-white',
}

/** Bars narrower than this (in % of the range) get their label beside them. */
const LABEL_INSIDE_MIN = 14

const MARKER_LINE: Record<ScheduleMarker['tone'], string> = {
  today: 'bg-red-800',
  gold: 'bg-gold',
}

export function ProjectList6({
  rows,
  rangeStart,
  rangeEnd,
  markers = [],
  labels,
  locale,
  expanded = false,
  className,
}: {
  rows: ScheduleRow[]
  rangeStart: string
  rangeEnd: string
  markers?: ScheduleMarker[]
  labels: ScheduleLabels
  /** BCP 47 locale for month and date labels. */
  locale: string
  /** Timeline only, names on the bars. */
  expanded?: boolean
  className?: string
}) {
  const [active, setActive] = useState<string | number | null>(null)

  const start = parse(rangeStart)
  const end = parse(rangeEnd) + DAY
  const span = end - start
  const pct = (time: number) => Math.min(100, Math.max(0, ((time - start) / span) * 100))
  const formatDate = (value: string) =>
    new Date(parse(value)).toLocaleDateString(locale, {
      month: 'short',
      day: 'numeric',
      timeZone: 'UTC',
    })

  const months: { key: string; label: string; left: number }[] = []
  const cursor = new Date(start)
  while (cursor.getTime() < end) {
    const monthStart = cursor.getTime()
    const january = cursor.getUTCMonth() === 0
    months.push({
      key: `${cursor.getUTCFullYear()}-${cursor.getUTCMonth()}`,
      label: cursor.toLocaleDateString(locale, {
        month: 'short',
        ...(january || months.length === 0 ? { year: 'numeric' } : {}),
        timeZone: 'UTC',
      }),
      left: pct(monthStart),
    })
    cursor.setTime(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1))
  }

  const lines = markers
    .map((m) => ({
      ...m,
      left: pct(parse(m.day) + DAY / 2),
      inRange: parse(m.day) >= start && parse(m.day) < end,
    }))
    .filter((m) => m.inRange)

  return (
    <div className={cn('flex flex-col gap-3', className)}>
      <div className="overflow-x-auto border border-linen bg-paper">
        <table
          className={cn(
            'w-full border-collapse text-sm',
            expanded ? 'min-w-[56rem]' : 'min-w-[60rem]',
          )}
        >
          <thead>
            <tr className="border-b border-linen bg-ivory text-left text-[10px] tracking-[0.2em] text-charcoal/60 uppercase">
              {!expanded && (
                <>
                  <th
                    scope="col"
                    className="sticky left-0 z-20 w-64 bg-ivory px-4 py-2 font-normal"
                  >
                    {labels.item}
                  </th>
                  <th scope="col" className="w-36 px-4 py-2 font-normal">
                    {labels.people}
                  </th>
                  <th scope="col" className="w-32 px-4 py-2 font-normal">
                    {labels.status}
                  </th>
                </>
              )}
              <th scope="col" className="px-4 py-0 font-normal">
                {expanded && <span className="sr-only">{labels.item}</span>}
                <div className="relative h-9 overflow-hidden">
                  {months.map((month) => (
                    <span
                      key={month.key}
                      className="absolute top-1/2 -translate-y-1/2 border-l border-linen pl-2 whitespace-nowrap normal-case"
                      style={{ left: `${month.left}%` }}
                    >
                      {month.label}
                    </span>
                  ))}
                </div>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-linen">
            {rows.map((row) => {
              const hasBar = Boolean(row.end)
              const rowEnd = row.end ? parse(row.end) + DAY : 0
              const rowStart = row.end
                ? Math.min(row.start ? parse(row.start) : rowEnd - DAY, rowEnd - DAY)
                : 0
              const left = pct(rowStart)
              const right = pct(rowEnd)
              const clippedStart = rowStart < start
              const clippedEnd = rowEnd > end
              const days = Math.max(1, Math.round((rowEnd - rowStart) / DAY))
              const startDay = hasBar ? new Date(rowStart).toISOString().slice(0, 10) : ''
              const dates = hasBar
                ? startDay === row.end
                  ? formatDate(row.end!)
                  : `${formatDate(startDay)} – ${formatDate(row.end!)}`
                : labels.noDates
              const isActive = active === row.id
              const labelInside = right - left >= LABEL_INSIDE_MIN
              // Late in the range: write the label before the bar so it isn't cut off.
              const labelBefore = right > 75
              return (
                <tr key={row.id} className="group hover:bg-white">
                  {!expanded && (
                    <>
                      <th
                        scope="row"
                        className="sticky left-0 z-10 bg-paper px-4 py-2.5 text-left font-normal group-hover:bg-white"
                      >
                        {row.onSelect ? (
                          <button
                            type="button"
                            onClick={row.onSelect}
                            className="block max-w-[15rem] truncate text-left font-serif text-base leading-snug hover:text-sage-dark focus-visible:outline-2 focus-visible:outline-gold"
                          >
                            {row.name}
                          </button>
                        ) : (
                          <p className="flex max-w-[15rem] items-center gap-1 font-serif text-base leading-snug">
                            <span className="truncate">{row.name}</span>
                            {row.nameExtra}
                          </p>
                        )}
                        {row.meta && (
                          <p className="flex max-w-[15rem] items-center overflow-hidden text-xs whitespace-nowrap text-charcoal/65">
                            {row.meta}
                          </p>
                        )}
                        <span className="sr-only">{dates}</span>
                      </th>
                      <td className="px-4 py-2.5">
                        {row.people ?? <span className="text-xs text-charcoal/45">—</span>}
                      </td>
                      <td className="px-4 py-2.5">
                        <span
                          className={`flex items-center gap-2 text-xs ${row.status === 'late' ? 'text-red-800' : 'text-charcoal/70'}`}
                        >
                          <span
                            aria-hidden="true"
                            className={cn('size-2 shrink-0 rounded-full', STATUS_DOT[row.status])}
                          />
                          {row.statusLabel}
                        </span>
                      </td>
                    </>
                  )}
                  <td className={cn('px-4', expanded ? 'py-1.5' : 'py-2.5')}>
                    <div className={cn('relative', expanded ? 'h-7' : 'h-8')}>
                      {months.map((month) => (
                        <span
                          key={month.key}
                          aria-hidden="true"
                          className="absolute inset-y-0 border-l border-dashed border-linen"
                          style={{ left: `${month.left}%` }}
                        />
                      ))}
                      {lines.map((m) => (
                        <span
                          key={m.day + m.tone}
                          aria-hidden="true"
                          className={cn('absolute -inset-y-3 w-px', MARKER_LINE[m.tone])}
                          style={{ left: `${m.left}%` }}
                        />
                      ))}
                      {hasBar ? (
                        <>
                          <Bar
                            row={row}
                            expanded={expanded}
                            labelInside={labelInside}
                            dates={dates}
                            duration={labels.duration(days)}
                            active={isActive}
                            onActive={(on) => setActive(on ? row.id : null)}
                            className={cn(
                              clippedStart && 'rounded-l-none',
                              clippedEnd && 'rounded-r-none',
                            )}
                            style={{ left: `${left}%`, width: `${Math.max(right - left, 0.5)}%` }}
                          />
                          {expanded && !labelInside && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute top-1/2 max-w-[45%] -translate-y-1/2 truncate px-2 font-serif text-sm whitespace-nowrap text-charcoal"
                              style={
                                labelBefore ? { right: `${100 - left}%` } : { left: `${right}%` }
                              }
                            >
                              {row.name}
                            </span>
                          )}
                        </>
                      ) : expanded && row.onSelect ? (
                        <button
                          type="button"
                          onClick={row.onSelect}
                          className="absolute top-1/2 left-2 max-w-[80%] -translate-y-1/2 truncate text-left text-sm hover:text-sage-dark focus-visible:outline-2 focus-visible:outline-gold"
                        >
                          <span className="font-serif">{row.name}</span>{' '}
                          <span className="text-xs text-charcoal/50 italic">
                            · {labels.noDates}
                          </span>
                        </button>
                      ) : (
                        <span className="absolute top-1/2 left-2 -translate-y-1/2 text-xs text-charcoal/50 italic">
                          {expanded && (
                            <span className="font-serif text-sm text-charcoal not-italic">
                              {row.name} ·{' '}
                            </span>
                          )}
                          {labels.noDates}
                        </span>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {lines.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-charcoal/70">
          {lines.map((m) => (
            <span key={m.day + m.tone} className="inline-flex items-center gap-2">
              <span aria-hidden="true" className={cn('h-3 w-px', MARKER_LINE[m.tone])} />
              {m.icon && (
                <Icon name={m.icon} className={m.tone === 'gold' ? 'text-gold' : 'text-red-800'} />
              )}
              {m.label}, {formatDate(m.day)}
            </span>
          ))}
        </p>
      )}
    </div>
  )
}

/** A row's bar with its hover / focus popup; a button when the row opens something. */
function Bar({
  row,
  expanded,
  labelInside,
  dates,
  duration,
  active,
  onActive,
  className,
  style,
}: {
  row: ScheduleRow
  expanded: boolean
  labelInside: boolean
  dates: string
  duration: string
  active: boolean
  onActive: (on: boolean) => void
  className?: string
  style: CSSProperties
}) {
  const Tag = row.onSelect ? 'button' : 'div'
  return (
    <Tag
      {...(row.onSelect ? { type: 'button' as const, onClick: row.onSelect } : { tabIndex: 0 })}
      aria-label={`${row.name}: ${dates}`}
      onPointerEnter={() => onActive(true)}
      onPointerLeave={() => onActive(false)}
      onFocus={() => onActive(true)}
      onBlur={() => onActive(false)}
      className={cn(
        'absolute top-1/2 z-10 min-w-2.5 -translate-y-1/2 rounded-full transition-shadow focus-visible:outline-none',
        expanded ? 'flex h-6 items-center overflow-visible' : 'h-2.5',
        row.onSelect ? 'cursor-pointer' : 'cursor-default',
        STATUS_BAR[row.status],
        active && 'ring-4 ring-gold/25',
        className,
      )}
      style={style}
    >
      {expanded && labelInside && (
        <span
          aria-hidden="true"
          className={cn(
            'min-w-0 truncate px-2.5 text-left font-serif text-sm whitespace-nowrap',
            STATUS_TEXT[row.status],
          )}
        >
          {row.name}
        </span>
      )}
      <AnimatePresence>
        {active && (
          <motion.span
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 4 }}
            transition={{ duration: 0.15 }}
            role="tooltip"
            className="pointer-events-none absolute bottom-full left-1/2 z-30 mb-2 block -translate-x-1/2 border border-linen bg-white px-2.5 py-1.5 text-xs whitespace-nowrap text-charcoal shadow-md"
          >
            {expanded && <span className="mr-1.5 font-serif text-sm">{row.name}</span>}
            <span className="font-medium">{dates}</span>
            <span className="ml-1.5 text-charcoal/60">{duration}</span>
          </motion.span>
        )}
      </AnimatePresence>
    </Tag>
  )
}
