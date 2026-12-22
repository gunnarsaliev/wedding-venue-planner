import type { TaskPriority, TaskStatus } from '@/lib/constants'

/**
 * Colour classes for task statuses and priorities. A plain module (no
 * 'use client'), so server components can read the values too.
 */

export const STATUS_STYLE: Record<TaskStatus, { pill: string; dot: string }> = {
  todo: { pill: 'border-charcoal/20 bg-white text-charcoal/75', dot: 'bg-charcoal/35' },
  in_progress: { pill: 'border-gold/60 bg-gold/10 text-charcoal', dot: 'bg-gold' },
  waiting: { pill: 'border-charcoal/20 bg-linen text-charcoal/75', dot: 'bg-charcoal/60' },
  done: { pill: 'border-sage bg-sage text-ivory', dot: 'bg-sage' },
}

export const PRIORITY_STYLE: Record<TaskPriority, { text: string; ring: string }> = {
  urgent: { text: 'text-red-800', ring: 'border-red-800/70' },
  high: { text: 'text-gold', ring: 'border-gold' },
  medium: { text: 'text-sage', ring: 'border-sage/70' },
  low: { text: 'text-charcoal/40', ring: 'border-charcoal/35' },
}
