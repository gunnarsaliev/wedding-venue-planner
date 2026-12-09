'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useActionState, useOptimistic, useState, useTransition } from 'react'
import { useFormStatus } from 'react-dom'
import { useTranslations } from 'next-intl'

import { EASE_OUT } from '@/components/motion'
import { Modal } from '@/components/ui/Modal'
import { btnGhost, btnPrimary, btnSecondary, inputCls, labelCls } from '@/components/ui/styles'
import { TIMELINE_AUDIENCES } from '@/lib/constants'

import { deleteTimelineItemAction, saveTimelineItemAction, type FormState } from './manageActions'

export type TimelineRow = {
  id: number
  timeSlot: string
  title: string
  locationArea: string | null
  audience: string | null
  notes: string | null
}

/** "Edit timeline" button + modal to add, edit, reorder-by-time and remove run-of-show items. */
export function TimelineEditor({ weddingId, items }: { weddingId: number; items: TimelineRow[] }) {
  const t = useTranslations('TimelineEditor')
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const [visible, removeOptimistic] = useOptimistic(items, (state, id: number) => state.filter((i) => i.id !== id))

  const remove = (id: number) =>
    startTransition(async () => {
      removeOptimistic(id)
      const res = await deleteTimelineItemAction(weddingId, id)
      setError(res.ok ? null : res.error)
    })

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={`${btnGhost} mt-2 min-h-11`}>
        {t('edit')}
      </button>

      <Modal
        open={open}
        onClose={() => {
          setOpen(false)
          setEditing(null)
        }}
        size="lg"
        title={t('title')}
        description={t('description')}
      >
        {error && (
          <p role="alert" className="mb-4 border border-red-800/30 bg-red-50 px-4 py-2 text-sm text-red-800">
            {error}
          </p>
        )}

        <AnimatePresence initial={false} mode="popLayout">
          {editing === 'new' ? (
            <motion.div key="new-form" layout initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} className="mb-6 border border-sage/50 bg-sage-soft/50 p-5">
              <p className="mb-4 text-xs font-medium tracking-[0.15em] text-sage uppercase">{t('newItem')}</p>
              <TimelineForm weddingId={weddingId} onDone={() => setEditing(null)} />
            </motion.div>
          ) : (
            <motion.div key="new-btn" layout initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mb-6">
              <button type="button" className={btnPrimary} onClick={() => setEditing('new')}>
                {t('add')}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {visible.length === 0 ? (
          <p className="py-8 text-center text-sm text-charcoal/75">{t('empty')}</p>
        ) : (
          <motion.ol layout className="border-l border-gold/50">
            <AnimatePresence initial={false}>
              {visible.map((item) => (
                <motion.li
                  key={item.id}
                  layout
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0, transition: { duration: 0.35, ease: EASE_OUT } }}
                  exit={{ opacity: 0, x: 16, transition: { duration: 0.2 } }}
                  className="relative py-2 pl-6 before:absolute before:top-[1.35rem] before:-left-[4px] before:size-[7px] before:rounded-full before:bg-gold"
                >
                  {editing === item.id ? (
                    <div className="border border-linen bg-white p-4">
                      <TimelineForm weddingId={weddingId} item={item} onDone={() => setEditing(null)} />
                    </div>
                  ) : (
                    <TimelineItem item={item} onEdit={() => setEditing(item.id)} onDelete={() => remove(item.id)} />
                  )}
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ol>
        )}
      </Modal>
    </>
  )
}

function TimelineItem({ item, onEdit, onDelete }: { item: TimelineRow; onEdit: () => void; onDelete: () => void }) {
  const t = useTranslations('TimelineEditor')
  const [confirming, setConfirming] = useState(false)
  const vendorOnly = item.audience === 'Behind-the-Scenes Vendor Only'
  return (
    <div className="group flex items-start gap-4 px-2 py-2 transition-colors hover:bg-ivory">
      <span className="w-14 shrink-0 font-serif text-xl text-gold tabular-nums">{item.timeSlot}</span>
      <div className="min-w-0 flex-1">
        <p className="font-medium">{item.title}</p>
        <p className="text-xs text-charcoal/75">
          {[item.locationArea, vendorOnly ? t('vendorsOnly') : null].filter(Boolean).join(' · ')}
        </p>
        {item.notes && <p className="mt-1 text-sm text-charcoal/75">{item.notes}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        {confirming ? (
          <>
            <button type="button" onClick={onDelete} className="bg-red-800 px-2.5 py-1 text-xs text-white hover:bg-red-900">
              {t('remove')}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="px-2.5 py-1 text-xs hover:underline">
              {t('keep')}
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={onEdit} aria-label={t('editLabel', { time: item.timeSlot, title: item.title })} className="px-2.5 py-1 text-xs font-medium tracking-wide text-sage uppercase hover:text-gold">
              {t('editItem')}
            </button>
            <button type="button" onClick={() => setConfirming(true)} aria-label={t('removeLabel', { time: item.timeSlot, title: item.title })} className="px-2 py-1 text-lg leading-none text-charcoal/60 hover:text-red-800">
              ×
            </button>
          </>
        )}
      </div>
    </div>
  )
}

function TimelineForm({ weddingId, item, onDone }: { weddingId: number; item?: TimelineRow; onDone: () => void }) {
  const t = useTranslations('TimelineEditor')
  const [state, action] = useActionState(async (prev: FormState, formData: FormData) => {
    const result = await saveTimelineItemAction(prev, formData)
    if (result.status === 'success') onDone()
    return result
  }, { status: 'idle' } as FormState)
  const err = (k: string) => (state.status === 'error' ? state.fieldErrors?.[k]?.[0] : undefined)
  const uid = item?.id ?? 'new'

  return (
    <form action={action} noValidate className="space-y-4">
      <input type="hidden" name="weddingId" value={weddingId} />
      {item && <input type="hidden" name="id" value={item.id} />}
      {state.status === 'error' && !state.fieldErrors && (
        <p role="alert" className="text-sm text-red-800">
          {state.message}
        </p>
      )}
      <div className="grid grid-cols-[7rem_1fr] gap-3">
        <div>
          <label htmlFor={`tl-time-${uid}`} className={labelCls}>
            {t('time')}
          </label>
          <input id={`tl-time-${uid}`} name="timeSlot" type="time" required data-autofocus defaultValue={item?.timeSlot} aria-invalid={err('timeSlot') ? true : undefined} className={inputCls} />
          {err('timeSlot') && <p className="mt-1 text-xs text-red-800">{err('timeSlot')}</p>}
        </div>
        <div>
          <label htmlFor={`tl-title-${uid}`} className={labelCls}>
            {t('what')}
          </label>
          <input id={`tl-title-${uid}`} name="title" required defaultValue={item?.title} placeholder={t('whatPlaceholder')} aria-invalid={err('title') ? true : undefined} className={inputCls} />
          {err('title') && <p className="mt-1 text-xs text-red-800">{err('title')}</p>}
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={`tl-loc-${uid}`} className={labelCls}>
            {t('where')}
          </label>
          <input id={`tl-loc-${uid}`} name="locationArea" defaultValue={item?.locationArea ?? ''} placeholder={t('wherePlaceholder')} className={inputCls} />
        </div>
        <div>
          <label htmlFor={`tl-aud-${uid}`} className={labelCls}>
            {t('visibleTo')}
          </label>
          <select id={`tl-aud-${uid}`} name="audience" defaultValue={item?.audience ?? TIMELINE_AUDIENCES[0]} className={inputCls}>
            <option value="Public Guest Program">{t('everyone')}</option>
            <option value="Behind-the-Scenes Vendor Only">{t('vendorsTeam')}</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={`tl-notes-${uid}`} className={labelCls}>
          {t('notes')}
        </label>
        <textarea id={`tl-notes-${uid}`} name="notes" rows={2} defaultValue={item?.notes ?? ''} className={inputCls} />
      </div>
      <div className="flex justify-end gap-3">
        <button type="button" onClick={onDone} className={btnSecondary}>
          {t('cancel')}
        </button>
        <SaveButton label={item ? t('save') : t('addToTimeline')} />
      </div>
    </form>
  )
}

export function SaveButton({ label }: { label: string }) {
  const t = useTranslations('TimelineEditor')
  const { pending } = useFormStatus()
  return (
    <button type="submit" disabled={pending} className={btnPrimary}>
      {pending ? t('saving') : label}
    </button>
  )
}
