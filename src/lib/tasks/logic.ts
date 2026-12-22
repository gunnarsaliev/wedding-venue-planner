/**
 * Pure task rules and shapes, shared by the server (actions, loaders) and the
 * task manager UI at /dashboard/tasks. No Payload or React imports.
 */
import {
  COMMENT_REACTIONS,
  TASK_PRIORITIES,
  type TaskCategory,
  type TaskPriority,
  type TaskStatus,
  type TimelinePhase,
} from '../constants'

export type TaskPerson = { id: number; name: string }

export type TaskSubtask = { id: string; label: string; done: boolean }

/** A task as the task manager shows it (one wedding's checklist). */
export type TaskItem = {
  id: number
  title: string
  description: string
  status: TaskStatus
  priority: TaskPriority
  category: TaskCategory | null
  timelinePhase: TimelinePhase | null
  /** yyyy-mm-dd or "" */
  dueDate: string
  assignedTo: number[]
  subtasks: TaskSubtask[]
  commentCount: number
  /** Day the task was added (yyyy-mm-dd or ""). */
  addedOn: string
  /** Day it was marked done (yyyy-mm-dd, or "" while open). */
  doneOn: string
}

export type CommentReaction = { emoji: string; userIds: number[] }

export type CommentItem = {
  id: number
  body: string
  createdAt: string
  author: TaskPerson | null
  reactions: CommentReaction[]
}

export type Reaction = (typeof COMMENT_REACTIONS)[number]

export const isReaction = (value: unknown): value is Reaction =>
  typeof value === 'string' && (COMMENT_REACTIONS as readonly string[]).includes(value)

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

/**
 * The calendar day of a stored date, as yyyy-mm-dd. Shifted by 12h so dates
 * saved at local midnight (admin UI, east of UTC) or UTC midnight (dashboard)
 * keep their day.
 */
export const toDay = (iso: string | null | undefined): string =>
  iso ? new Date(new Date(iso).getTime() + 12 * 60 * 60 * 1000).toISOString().slice(0, 10) : ''

/** yyyy-mm-dd → the ISO timestamp stored for it (UTC midnight), or null for "". */
export const fromDay = (day: string): string | null => (day ? new Date(`${day}T00:00:00.000Z`).toISOString() : null)

export const todayDay = (now = new Date()) => now.toISOString().slice(0, 10)

/** yyyy-mm-dd plus `days` calendar days. */
export const addDays = (day: string, days: number) => {
  const date = new Date(`${day}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

export const isOverdue = (task: Pick<TaskItem, 'status' | 'dueDate'>, today: string) =>
  task.status !== 'done' && task.dueDate !== '' && task.dueDate < today

/* ------------------------------------------------------------------ */
/* Filtering and sorting                                               */
/* ------------------------------------------------------------------ */

export type TaskSort = 'due' | 'priority' | 'title' | 'phase'

/** '' = anyone, 'me', 'none' = unassigned, or a user id as a string. */
export type AssigneeFilter = string

export type TaskFilters = {
  query: string
  statuses: TaskStatus[]
  priorities: TaskPriority[]
  categories: TaskCategory[]
  phases: TimelinePhase[]
  assignee: AssigneeFilter
}

const PRIORITY_WEIGHT = Object.fromEntries(TASK_PRIORITIES.map((p, i) => [p, i])) as Record<TaskPriority, number>

export function filterTasks(
  tasks: TaskItem[],
  filters: TaskFilters,
  ctx: { currentUserId: number; memberIds: number[]; searchText?: (task: TaskItem) => string },
): TaskItem[] {
  const query = filters.query.trim().toLowerCase()
  return tasks.filter((task) => {
    if (filters.statuses.length && !filters.statuses.includes(task.status)) return false
    if (filters.priorities.length && !filters.priorities.includes(task.priority)) return false
    if (filters.categories.length && !(task.category && filters.categories.includes(task.category))) return false
    if (filters.phases.length && !(task.timelinePhase && filters.phases.includes(task.timelinePhase))) return false
    if (filters.assignee === 'me' && !task.assignedTo.includes(ctx.currentUserId)) return false
    // People who left the wedding don't count as assignees.
    if (filters.assignee === 'none' && task.assignedTo.some((id) => ctx.memberIds.includes(id))) return false
    if (/^\d+$/.test(filters.assignee) && !task.assignedTo.includes(Number(filters.assignee))) return false
    if (!query) return true
    const haystack = ctx.searchText
      ? ctx.searchText(task)
      : [task.title, task.description, ...task.subtasks.map((s) => s.label)].join(' ')
    return haystack.toLowerCase().includes(query)
  })
}

/** Undated tasks go last whatever the sort; ties fall back to due date, then title. */
export function sortTasks(tasks: TaskItem[], sort: TaskSort, phaseOrder: readonly string[] = []): TaskItem[] {
  const byDue = (a: TaskItem, b: TaskItem) => {
    if (a.dueDate === b.dueDate) return a.title.localeCompare(b.title)
    if (!a.dueDate) return 1
    if (!b.dueDate) return -1
    return a.dueDate.localeCompare(b.dueDate)
  }
  const rank = (phase: string | null) => (phase === null ? phaseOrder.length : Math.max(phaseOrder.indexOf(phase), 0))
  return [...tasks].sort((a, b) => {
    if (sort === 'title') return a.title.localeCompare(b.title)
    if (sort === 'priority') return PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority] || byDue(a, b)
    if (sort === 'phase') return rank(a.timelinePhase) - rank(b.timelinePhase) || byDue(a, b)
    return byDue(a, b)
  })
}

/* ------------------------------------------------------------------ */
/* Subtasks                                                            */
/* ------------------------------------------------------------------ */

/**
 * The status a task moves to after its checklist changes: ticking the last
 * subtask completes it, unticking one reopens it, and the first tick starts it.
 * Returns null when the status should stay.
 */
export function statusAfterSubtasks(status: TaskStatus, subtasks: Pick<TaskSubtask, 'done'>[]): TaskStatus | null {
  if (subtasks.length === 0) return null
  const doneCount = subtasks.filter((s) => s.done).length
  if (doneCount === subtasks.length) return status === 'done' ? null : 'done'
  if (status === 'done') return 'in_progress'
  if (status === 'todo' && doneCount > 0) return 'in_progress'
  return null
}

/* ------------------------------------------------------------------ */
/* Reactions                                                           */
/* ------------------------------------------------------------------ */

/** One reaction per person: the same emoji removes it, another one replaces it. */
export function toggleReaction<T extends { emoji: string; user: number }>(reactions: T[], emoji: string, userId: number): { emoji: string; user: number }[] {
  const mine = reactions.find((r) => r.user === userId)
  const others = reactions.filter((r) => r.user !== userId).map(({ emoji, user }) => ({ emoji, user }))
  return mine?.emoji === emoji ? others : [...others, { emoji, user: userId }]
}

/** Stored reactions (one row per person) grouped by emoji, in first-use order. */
export function groupReactions(reactions: { emoji: string; user: number }[]): CommentReaction[] {
  const groups = new Map<string, number[]>()
  for (const r of reactions) groups.set(r.emoji, [...(groups.get(r.emoji) ?? []), r.user])
  return [...groups].map(([emoji, userIds]) => ({ emoji, userIds }))
}

/* ------------------------------------------------------------------ */
/* Lexical → text (old rich-text descriptions)                         */
/* ------------------------------------------------------------------ */

type LexicalNode = { type?: string; text?: string; children?: LexicalNode[] }

/** Plain text of a Lexical document: blocks on their own lines, inline text joined. */
export function lexicalToText(value: unknown): string {
  if (typeof value === 'string') return value
  const root = (value as { root?: LexicalNode } | null)?.root
  if (!root) return ''
  const walk = (node: LexicalNode): string => {
    if (typeof node.text === 'string') return node.text
    if (node.type === 'linebreak') return '\n'
    if (node.type === 'list') return (node.children ?? []).map((item) => `- ${walk(item)}`).join('\n')
    return (node.children ?? []).map(walk).join('')
  }
  return (root.children ?? [])
    .map(walk)
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

// ---------------------------------------------------------------------------
// Progress log: what happened to the checklist, day by day (UTC days, like
// the rest of the task dates).

export type ProgressTask = Pick<TaskItem, 'id' | 'title' | 'status' | 'priority' | 'timelinePhase' | 'dueDate' | 'assignedTo'> & {
  createdAt: string | null
  completedAt: string | null
}

export type ProgressComment = { task: number; createdAt: string }

export type ProgressRef = { id: number; title: string }

export type ProgressDay = {
  day: string
  completed: (ProgressRef & { timelinePhase: string | null })[]
  added: ProgressRef[]
  discussed: (ProgressRef & { count: number })[]
}

/** Timestamp → its UTC calendar day, or '' when missing or invalid. */
export const eventDay = (iso: string | null | undefined): string => {
  if (!iso) return ''
  const time = new Date(iso).getTime()
  return Number.isNaN(time) ? '' : new Date(time).toISOString().slice(0, 10)
}

/**
 * Completed, added and commented tasks grouped by day, newest day first.
 * Completions count only for tasks that are still done; comments on tasks the
 * viewer can't see are dropped.
 */
export function buildProgressLog(tasks: ProgressTask[], comments: ProgressComment[]): ProgressDay[] {
  const byId = new Map(tasks.map((task) => [task.id, task]))
  const days = new Map<string, ProgressDay>()
  const dayOf = (day: string) => {
    let entry = days.get(day)
    if (!entry) {
      entry = { day, completed: [], added: [], discussed: [] }
      days.set(day, entry)
    }
    return entry
  }

  for (const task of tasks) {
    const added = eventDay(task.createdAt)
    if (added) dayOf(added).added.push({ id: task.id, title: task.title })
    const completed = task.status === 'done' ? eventDay(task.completedAt) : ''
    if (completed) dayOf(completed).completed.push({ id: task.id, title: task.title, timelinePhase: task.timelinePhase })
  }

  const talk = new Map<string, Map<number, number>>()
  for (const comment of comments) {
    const day = eventDay(comment.createdAt)
    if (!day || !byId.has(comment.task)) continue
    const perTask = talk.get(day) ?? new Map<number, number>()
    perTask.set(comment.task, (perTask.get(comment.task) ?? 0) + 1)
    talk.set(day, perTask)
  }
  for (const [day, perTask] of talk) {
    dayOf(day).discussed.push(...[...perTask].map(([id, count]) => ({ id, title: byId.get(id)!.title, count })))
  }

  const byTitle = (a: ProgressRef, b: ProgressRef) => a.title.localeCompare(b.title)
  return [...days.values()]
    .map((d) => ({ ...d, completed: d.completed.sort(byTitle), added: d.added.sort(byTitle), discussed: d.discussed.sort((a, b) => b.count - a.count || byTitle(a, b)) }))
    .sort((a, b) => b.day.localeCompare(a.day))
}

export type PhaseSchedule<P extends string> = {
  phase: P | null
  total: number
  done: number
  /** First day a task in the phase was added, or its earliest date; "" when none. */
  start: string
  /** Latest due (or done) day in the phase; "" when no task has a date. */
  end: string
  status: 'planned' | 'active' | 'done' | 'late'
  assignees: number[]
}

/**
 * One row per phase (in the given order, null = no phase, empty phases
 * skipped): done / total, the span from the first task added to the last due
 * or done day, an overall status and everyone assigned.
 */
export function phaseSchedule<P extends string>(
  tasks: Pick<ProgressTask, 'status' | 'timelinePhase' | 'dueDate' | 'createdAt' | 'completedAt' | 'assignedTo'>[],
  phases: readonly P[],
  today: string,
): PhaseSchedule<P>[] {
  return [...phases, null]
    .map((phase) => {
      const inPhase = tasks.filter((task) => (task.timelinePhase ?? null) === phase)
      const done = inPhase.filter((task) => task.status === 'done').length
      const ends = inPhase.flatMap((task) => {
        const day = task.status === 'done' ? eventDay(task.completedAt) || task.dueDate : task.dueDate
        return day ? [day] : []
      })
      const starts = inPhase.flatMap((task) => {
        const day = eventDay(task.createdAt)
        return day ? [day] : []
      })
      const end = ends.reduce((a, b) => (b > a ? b : a), '')
      const start = [...starts, ...ends].reduce((a, b) => (a === '' || b < a ? b : a), '')
      const late = inPhase.some((task) => task.status !== 'done' && task.dueDate !== '' && task.dueDate < today)
      const started = inPhase.some((task) => task.status !== 'todo')
      return {
        phase,
        total: inPhase.length,
        done,
        start: end ? (start > end ? end : start) : '',
        end,
        status: (done === inPhase.length ? 'done' : late ? 'late' : started ? 'active' : 'planned') as PhaseSchedule<P>['status'],
        assignees: [...new Set(inPhase.flatMap((task) => task.assignedTo))],
      }
    })
    .filter((p) => p.total > 0)
}

/**
 * The range a schedule should show: whole months from the earliest day (but at
 * most `maxPastDays` before today) to the latest of the days, the wedding day
 * and a month from today.
 */
export function scheduleRange(days: string[], today: string, weddingDay = '', maxPastDays = 90) {
  const all = [today, weddingDay, ...days].filter(Boolean)
  const earliest = all.reduce((a, b) => (b < a ? b : a))
  const latest = [...all, addDays(today, 30)].reduce((a, b) => (b > a ? b : a))
  const floor = addDays(today, -maxPastDays)
  const monthStart = (day: string) => `${day.slice(0, 7)}-01`
  return {
    rangeStart: monthStart(earliest < floor ? floor : earliest),
    rangeEnd: addDays(monthStart(addDays(monthStart(latest), 32)), -1),
  }
}
