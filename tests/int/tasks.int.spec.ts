import { describe, expect, it } from 'vitest'

import { TIMELINE_PHASES } from '@/lib/constants'
import {
  addDays,
  buildProgressLog,
  eventDay,
  filterTasks,
  fromDay,
  groupReactions,
  isOverdue,
  lexicalToText,
  phaseSchedule,
  scheduleRange,
  sortTasks,
  statusAfterSubtasks,
  toDay,
  toggleReaction,
  type ProgressTask,
  type TaskFilters,
  type TaskItem,
} from '@/lib/tasks/logic'
import { currentPhase, phasePlan, phaseTiming, phaseWindows } from '@/lib/tasks/phases'

const task = (over: Partial<TaskItem>): TaskItem => ({
  id: 1,
  title: 'Task',
  description: '',
  status: 'todo',
  priority: 'medium',
  category: null,
  timelinePhase: null,
  dueDate: '',
  assignedTo: [],
  subtasks: [],
  commentCount: 0,
  addedOn: '',
  doneOn: '',
  ...over,
})

const noFilters: TaskFilters = { query: '', statuses: [], priorities: [], categories: [], phases: [], assignee: '' }
const ctx = { currentUserId: 1, memberIds: [1, 2] }

describe('dates', () => {
  it('keeps the calendar day of dates saved at local or UTC midnight', () => {
    expect(toDay('2027-06-12T00:00:00.000Z')).toBe('2027-06-12')
    expect(toDay('2027-06-11T21:00:00.000Z')).toBe('2027-06-12') // Sofia midnight
    expect(toDay(null)).toBe('')
    expect(fromDay('2027-06-12')).toBe('2027-06-12T00:00:00.000Z')
    expect(fromDay('')).toBeNull()
  })
  it('adds days across months', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04')
  })
  it('flags open tasks past their due date', () => {
    expect(isOverdue({ status: 'todo', dueDate: '2026-12-20' }, '2026-12-21')).toBe(true)
    expect(isOverdue({ status: 'done', dueDate: '2026-12-20' }, '2026-12-21')).toBe(false)
    expect(isOverdue({ status: 'todo', dueDate: '' }, '2026-12-21')).toBe(false)
  })
})

describe('filterTasks', () => {
  const tasks = [
    task({ id: 1, title: 'Book venue', status: 'todo', priority: 'urgent', assignedTo: [1], timelinePhase: '9-12 Months Out' }),
    task({ id: 2, title: 'Cake tasting', status: 'done', priority: 'low', assignedTo: [2], subtasks: [{ id: 'a', label: 'Chocolate', done: true }] }),
    task({ id: 3, title: 'Vows', status: 'waiting', assignedTo: [9] }), // 9 left the wedding
  ]
  const ids = (filters: Partial<TaskFilters>) => filterTasks(tasks, { ...noFilters, ...filters }, ctx).map((t) => t.id)

  it('filters by status and priority', () => {
    expect(ids({ statuses: ['todo', 'waiting'] })).toEqual([1, 3])
    expect(ids({ priorities: ['low'] })).toEqual([2])
  })
  it('filters by person: me, someone, or nobody still on the wedding', () => {
    expect(ids({ assignee: 'me' })).toEqual([1])
    expect(ids({ assignee: '2' })).toEqual([2])
    expect(ids({ assignee: 'none' })).toEqual([3])
  })
  it('searches titles and subtasks, ignoring case', () => {
    expect(ids({ query: 'CHOCO' })).toEqual([2])
    expect(ids({ query: 'venue' })).toEqual([1])
  })
})

describe('sortTasks', () => {
  const tasks = [
    task({ id: 1, title: 'B', dueDate: '', priority: 'urgent' }),
    task({ id: 2, title: 'A', dueDate: '2027-01-10', priority: 'low', timelinePhase: '1 Month Out' }),
    task({ id: 3, title: 'C', dueDate: '2027-01-05', priority: 'high', timelinePhase: '9-12 Months Out' }),
  ]
  const order = (sort: Parameters<typeof sortTasks>[1]) => sortTasks(tasks, sort, TIMELINE_PHASES).map((t) => t.id)

  it('puts undated tasks last when sorting by due date', () => expect(order('due')).toEqual([3, 2, 1]))
  it('sorts by priority, most urgent first', () => expect(order('priority')).toEqual([1, 3, 2]))
  it('sorts by timeline phase, unphased last', () => expect(order('phase')).toEqual([3, 2, 1]))
  it('sorts by title', () => expect(order('title')).toEqual([2, 1, 3]))
})

describe('statusAfterSubtasks', () => {
  const s = (...done: boolean[]) => done.map((d) => ({ done: d }))
  it('completes the task when the last subtask is ticked', () => expect(statusAfterSubtasks('in_progress', s(true, true))).toBe('done'))
  it('reopens a done task when a subtask is unticked', () => expect(statusAfterSubtasks('done', s(true, false))).toBe('in_progress'))
  it('starts a to-do task on the first tick', () => expect(statusAfterSubtasks('todo', s(true, false))).toBe('in_progress'))
  it('leaves waiting tasks and empty checklists alone', () => {
    expect(statusAfterSubtasks('waiting', s(true, false))).toBeNull()
    expect(statusAfterSubtasks('todo', [])).toBeNull()
  })
})

describe('reactions', () => {
  const stored = [
    { emoji: '👍', user: 1 },
    { emoji: '❤️', user: 2 },
  ]
  it('adds, replaces and removes only the caller’s reaction', () => {
    expect(toggleReaction(stored, '🎉', 3)).toEqual([...stored, { emoji: '🎉', user: 3 }])
    expect(toggleReaction(stored, '❤️', 1)).toEqual([{ emoji: '❤️', user: 2 }, { emoji: '❤️', user: 1 }])
    expect(toggleReaction(stored, '👍', 1)).toEqual([{ emoji: '❤️', user: 2 }])
  })
  it('groups reactions by emoji', () => {
    expect(groupReactions([...stored, { emoji: '👍', user: 3 }])).toEqual([
      { emoji: '👍', userIds: [1, 3] },
      { emoji: '❤️', userIds: [2] },
    ])
  })
})

describe('lexicalToText', () => {
  it('turns old rich-text notes into plain text', () => {
    const doc = {
      root: {
        children: [
          { type: 'paragraph', children: [{ type: 'text', text: 'Call the ' }, { type: 'text', text: 'florist' }] },
          { type: 'list', children: [{ type: 'listitem', children: [{ type: 'text', text: 'Peonies' }] }, { type: 'listitem', children: [{ type: 'text', text: 'Roses' }] }] },
        ],
      },
    }
    expect(lexicalToText(doc)).toBe('Call the florist\n- Peonies\n- Roses')
    expect(lexicalToText(null)).toBe('')
    expect(lexicalToText('already text')).toBe('already text')
  })
})

describe('progress log', () => {
  const base = { priority: 'medium' as const, timelinePhase: null, dueDate: '', assignedTo: [] as number[] }
  const tasks: ProgressTask[] = [
    { ...base, id: 1, title: 'Book venue', status: 'done', timelinePhase: '9-12 Months Out', createdAt: '2026-11-01T09:00:00Z', completedAt: '2026-11-03T18:00:00Z' },
    { ...base, id: 2, title: 'Order cake', status: 'todo', createdAt: '2026-11-03T08:00:00Z', completedAt: null },
    // Reopened: its old completedAt must not count.
    { ...base, id: 3, title: 'Florist', status: 'in_progress', createdAt: '2026-11-01T10:00:00Z', completedAt: '2026-11-02T10:00:00Z' },
  ]
  const comments = [
    { task: 2, createdAt: '2026-11-03T09:00:00Z' },
    { task: 2, createdAt: '2026-11-03T11:00:00Z' },
    { task: 99, createdAt: '2026-11-03T11:00:00Z' }, // not visible
  ]

  it('groups completions, additions and comments by day, newest first', () => {
    const log = buildProgressLog(tasks, comments)
    expect(log.map((d) => d.day)).toEqual(['2026-11-03', '2026-11-01'])
    expect(log[0].completed).toEqual([{ id: 1, title: 'Book venue', timelinePhase: '9-12 Months Out' }])
    expect(log[0].added).toEqual([{ id: 2, title: 'Order cake' }])
    expect(log[0].discussed).toEqual([{ id: 2, title: 'Order cake', count: 2 }])
    expect(log[1].added.map((r) => r.title)).toEqual(['Book venue', 'Florist'])
    expect(log[1].completed).toEqual([])
  })

  it('ignores missing or invalid timestamps', () => {
    expect(eventDay(null)).toBe('')
    expect(eventDay('nope')).toBe('')
    expect(buildProgressLog([{ ...tasks[1], createdAt: null }], [])).toEqual([])
  })

  it('schedules each phase: counts, span, status and people', () => {
    const row = (over: Partial<ProgressTask>): ProgressTask => ({ ...base, id: 1, title: 'x', status: 'todo', createdAt: null, completedAt: null, ...over })
    const rows = [
      row({ timelinePhase: 'Wedding Week', status: 'done', createdAt: '2026-11-01T10:00:00Z', completedAt: '2026-11-05T10:00:00Z', assignedTo: [1] }),
      row({ timelinePhase: 'Wedding Week', status: 'in_progress', createdAt: '2026-11-02T10:00:00Z', dueDate: '2026-12-30', assignedTo: [1, 2] }),
      row({ timelinePhase: '1 Month Out', dueDate: '2026-12-01', createdAt: '2026-11-03T10:00:00Z' }),
      row({ status: 'done', createdAt: '2026-11-04T10:00:00Z', completedAt: '2026-11-04T12:00:00Z' }),
    ]
    expect(phaseSchedule(rows, ['9-12 Months Out', '1 Month Out', 'Wedding Week'] as const, '2026-12-10')).toEqual([
      { phase: '1 Month Out', total: 1, done: 0, start: '2026-11-03', end: '2026-12-01', status: 'late', assignees: [] },
      { phase: 'Wedding Week', total: 2, done: 1, start: '2026-11-01', end: '2026-12-30', status: 'active', assignees: [1, 2] },
      { phase: null, total: 1, done: 1, start: '2026-11-04', end: '2026-11-04', status: 'done', assignees: [] },
    ])
  })
})

describe('scheduleRange', () => {
  it('covers whole months from the earliest day to the wedding', () => {
    expect(scheduleRange(['2026-11-20', '2027-01-05'], '2026-12-10', '2027-06-14')).toEqual({ rangeStart: '2026-11-01', rangeEnd: '2027-06-30' })
  })
  it('reaches at most 90 days back and at least a month ahead', () => {
    expect(scheduleRange(['2025-01-01'], '2026-12-10')).toEqual({ rangeStart: '2026-09-01', rangeEnd: '2027-01-31' })
  })
})

describe('phase plan', () => {
  // Four months of preparation: planning began 22 Dec, wedding 22 Apr.
  const plan = phasePlan('2027-04-22', '2026-12-22T15:30:00.000Z')!

  it('splits the time before the wedding week into four equal phases', () => {
    expect(phaseWindows(plan)).toEqual({
      '9-12 Months Out': { from: '2026-12-22', to: '2027-01-19' },
      '6-8 Months Out': { from: '2027-01-20', to: '2027-02-17' },
      '3-5 Months Out': { from: '2027-02-18', to: '2027-03-17' },
      '1 Month Out': { from: '2027-03-18', to: '2027-04-15' },
      'Wedding Week': { from: '2027-04-16', to: '2027-04-22' },
    })
  })

  it('places phases relative to today', () => {
    expect(phaseTiming('9-12 Months Out', plan, '2027-02-01')).toMatchObject({ state: 'past' })
    expect(phaseTiming('6-8 Months Out', plan, '2027-02-01')).toMatchObject({ state: 'now', to: '2027-02-17' })
    expect(phaseTiming('3-5 Months Out', plan, '2027-02-01')).toMatchObject({ state: 'future', from: '2027-02-18' })
    expect(currentPhase(plan, '2027-04-20')).toBe('Wedding Week')
    expect(currentPhase(plan, '2027-05-01')).toBeNull()
  })

  it('caps the plan at a year and needs a wedding date', () => {
    expect(phasePlan('2027-04-22', '2024-01-01')).toEqual({ start: '2026-04-22', wedding: '2027-04-22' })
    expect(phasePlan('', '2026-12-22')).toBeNull()
    expect(phasePlan('2027-04-22', null)).toEqual({ start: '2026-04-22', wedding: '2027-04-22' })
    expect(phaseTiming('Unknown', plan, '2027-02-01')).toBeNull()
  })

  it('still gives every phase a window in a very short plan', () => {
    const windows = phaseWindows(phasePlan('2027-01-10', '2026-12-31')!)
    expect(Object.values(windows).every((w) => w.from <= w.to)).toBe(true)
    expect(windows['Wedding Week'].to).toBe('2027-01-10')
  })
})
