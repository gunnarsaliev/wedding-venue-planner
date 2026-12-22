'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { ProgressBar } from '@/components/motion'
import { Icon } from '@/components/ui/Icon'
import type { TaskSubtask } from '@/lib/tasks/logic'

/**
 * The checklist inside a task. Every change hands the whole list to
 * `onChange`, which saves it at once; titles save on blur or Enter.
 * Unsaved rows get a `new-` id that the server replaces.
 */

const newId = () => `new-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`

export function TaskSubtasks({
  subtasks,
  onChange,
  readOnly = false,
  busy = false,
}: {
  subtasks: TaskSubtask[]
  onChange: (next: TaskSubtask[]) => void
  readOnly?: boolean
  busy?: boolean
}) {
  const t = useTranslations('Tasks')
  const [draft, setDraft] = useState('')
  const done = subtasks.filter((s) => s.done).length
  const pct = subtasks.length ? Math.round((done / subtasks.length) * 100) : 0

  const add = () => {
    const label = draft.trim()
    if (!label) return
    onChange([...subtasks, { id: newId(), label, done: false }])
    setDraft('')
  }
  const update = (id: string, change: Partial<TaskSubtask>) => onChange(subtasks.map((s) => (s.id === id ? { ...s, ...change } : s)))

  return (
    <section aria-labelledby="task-subtasks-heading" aria-busy={busy || undefined}>
      <div className="flex items-center justify-between border-b border-linen pb-2">
        <h3 id="task-subtasks-heading" className="text-xs font-medium tracking-[0.15em] uppercase">
          {t('subtasks.title')}
        </h3>
        {subtasks.length > 0 && (
          <span className="text-xs text-charcoal/70 tabular-nums">{t('subtasks.progress', { done, total: subtasks.length })}</span>
        )}
      </div>

      {subtasks.length > 0 && (
        <ProgressBar value={pct} className="mt-2 h-1 bg-linen" barClassName="bg-gradient-to-r from-sage to-gold" label={t('subtasks.title')} />
      )}

      <ul className={`mt-1 ${busy ? 'animate-pulse' : ''}`}>
        <AnimatePresence initial={false}>
          {subtasks.map((s) => (
            <motion.li
              key={s.id}
              layout="position"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0, transition: { duration: 0.15 } }}
              className="group/subtask"
            >
              <SubtaskRow
                item={s}
                readOnly={readOnly}
                onToggle={(value) => update(s.id, { done: value })}
                onRename={(label) => update(s.id, { label })}
                onRemove={() => onChange(subtasks.filter((o) => o.id !== s.id))}
              />
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>

      {!readOnly && (
        <form
          className="mt-1 flex min-h-10 items-center gap-3"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <Icon name="plus" className="ml-0.5 text-charcoal/50" />
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={add}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && draft) {
                e.stopPropagation()
                setDraft('')
              }
            }}
            maxLength={500}
            placeholder={t('subtasks.placeholder')}
            aria-label={t('subtasks.placeholder')}
            className="min-h-10 min-w-0 flex-1 bg-transparent text-sm placeholder:text-charcoal/50 focus:outline-none"
          />
        </form>
      )}
      {readOnly && subtasks.length === 0 && <p className="mt-2 text-sm text-charcoal/70 italic">{t('subtasks.none')}</p>}
    </section>
  )
}

function SubtaskRow({
  item,
  readOnly,
  onToggle,
  onRename,
  onRemove,
}: {
  item: TaskSubtask
  readOnly: boolean
  onToggle: (done: boolean) => void
  onRename: (label: string) => void
  onRemove: () => void
}) {
  const t = useTranslations('Tasks')
  const [label, setLabel] = useState(item.label)
  const [synced, setSynced] = useState(item.label)
  if (synced !== item.label) {
    setSynced(item.label)
    setLabel(item.label)
  }
  const commit = () => {
    const value = label.trim()
    if (!value) setLabel(item.label)
    else if (value !== item.label) onRename(value)
  }

  return (
    <div className="flex min-h-10 items-center gap-3 transition-colors hover:bg-ivory">
      <input
        type="checkbox"
        checked={item.done}
        onChange={(e) => onToggle(e.target.checked)}
        aria-label={item.done ? t('markNotDone', { title: item.label }) : t('markDone', { title: item.label })}
        className="ml-0.5 size-4 shrink-0 accent-sage"
      />
      {readOnly ? (
        <span className={`flex-1 text-sm ${item.done ? 'text-charcoal/60 line-through decoration-gold/60' : ''}`}>{item.label}</span>
      ) : (
        <input
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') {
              e.stopPropagation()
              setLabel(item.label)
            }
          }}
          maxLength={500}
          aria-label={t('subtasks.rename')}
          className={`min-h-9 min-w-0 flex-1 bg-transparent text-sm focus:outline-none ${item.done ? 'text-charcoal/60 line-through decoration-gold/60' : ''}`}
        />
      )}
      {!readOnly && (
        <button
          type="button"
          onClick={onRemove}
          aria-label={t('subtasks.remove', { title: item.label })}
          className="flex size-8 shrink-0 items-center justify-center text-charcoal/50 transition hover:text-red-800 sm:opacity-0 sm:group-focus-within/subtask:opacity-100 sm:group-hover/subtask:opacity-100"
        >
          <Icon name="x" />
        </button>
      )}
    </div>
  )
}
