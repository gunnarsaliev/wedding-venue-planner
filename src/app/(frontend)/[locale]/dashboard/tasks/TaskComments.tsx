'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useFormatter, useTranslations } from 'next-intl'
import { useEffect, useState, useTransition } from 'react'

import { Icon } from '@/components/ui/Icon'
import { COMMENT_REACTIONS } from '@/lib/constants'
import type { CommentItem, TaskPerson } from '@/lib/tasks/logic'

import { addCommentAction, deleteCommentAction, listCommentsAction, toggleReactionAction } from './actions'
import { Avatar, Popover } from './task-ui'

// Comments already loaded, per task: reopening a task shows them at once
// while a fresh copy loads in the background.
const cache = new Map<number, CommentItem[]>()

/** The signed-in user's reaction toggled locally (same rule as the server). */
function toggleLocally(comment: CommentItem, emoji: string, me: number): CommentItem {
  const mine = comment.reactions.find((r) => r.userIds.includes(me))?.emoji
  const reactions = comment.reactions
    .map((r) => ({ ...r, userIds: r.userIds.filter((id) => id !== me) }))
    .filter((r) => r.userIds.length > 0)
  if (mine !== emoji) {
    const existing = reactions.find((r) => r.emoji === emoji)
    if (existing) existing.userIds = [...existing.userIds, me]
    else reactions.push({ emoji, userIds: [me] })
  }
  return { ...comment, reactions }
}

const hoverAction =
  'flex size-8 items-center justify-center text-charcoal/60 transition hover:text-charcoal focus-visible:outline-2 focus-visible:outline-gold sm:opacity-0 sm:group-hover/comment:opacity-100 sm:group-focus-within/comment:opacity-100 aria-expanded:opacity-100'

export function TaskComments({
  weddingId,
  taskId,
  me,
  people,
  onCountChange,
}: {
  weddingId: number
  taskId: number
  me: TaskPerson
  /** Everyone on the wedding, to name who reacted. */
  people: TaskPerson[]
  onCountChange?: (count: number) => void
}) {
  const t = useTranslations('Tasks')
  const format = useFormatter()
  const [comments, setCommentsState] = useState<CommentItem[] | null>(() => cache.get(taskId) ?? null)
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [copied, setCopied] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const nameOf = new Map(people.map((p) => [p.id, p.name]))

  const setComments = (update: (current: CommentItem[] | null) => CommentItem[] | null) =>
    setCommentsState((current) => {
      const next = update(current)
      if (next) {
        cache.set(taskId, next)
        onCountChange?.(next.filter((c) => c.id > 0).length)
      }
      return next
    })

  useEffect(() => {
    let cancelled = false
    listCommentsAction(weddingId, taskId).then((res) => {
      if (cancelled) return
      if (res.ok) {
        cache.set(taskId, res.data)
        setCommentsState(res.data)
      } else setError(res.error)
    })
    return () => {
      cancelled = true
    }
  }, [weddingId, taskId])

  const replace = (updated: CommentItem) => setComments((list) => list?.map((c) => (c.id === updated.id ? updated : c)) ?? list)

  // Shown at once with a temporary (negative) id, swapped for the saved comment.
  const submit = () => {
    const body = draft.trim()
    if (!body) return
    const tempId = -Date.now()
    setComments((list) => [...(list ?? []), { id: tempId, body, createdAt: new Date().toISOString(), author: me, reactions: [] }])
    setDraft('')
    setError(null)
    startTransition(async () => {
      const res = await addCommentAction(weddingId, taskId, body)
      if (res.ok) setComments((list) => list?.map((c) => (c.id === tempId ? res.data : c)) ?? list)
      else {
        setError(res.error)
        setComments((list) => list?.filter((c) => c.id !== tempId) ?? list)
        setDraft((value) => value || body)
      }
    })
  }

  const remove = (comment: CommentItem) => {
    const before = comments
    setComments((list) => list?.filter((c) => c.id !== comment.id) ?? list)
    startTransition(async () => {
      const res = await deleteCommentAction(weddingId, comment.id)
      if (!res.ok) {
        setError(res.error)
        setComments(() => before)
      }
    })
  }

  const react = (comment: CommentItem, emoji: string) => {
    if (comment.id < 0) return
    replace(toggleLocally(comment, emoji, me.id))
    startTransition(async () => {
      const res = await toggleReactionAction(weddingId, comment.id, emoji)
      if (res.ok) replace(res.data)
      else {
        setError(res.error)
        replace(comment)
      }
    })
  }

  const copy = async (text: string, message: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(message)
      setTimeout(() => setCopied(null), 2000)
    } catch {
      setError(t('comments.errors.copy'))
    }
  }

  const when = (iso: string) => {
    const date = new Date(iso)
    const now = new Date()
    const time = format.dateTime(date, { hour: 'numeric', minute: '2-digit' })
    const yesterday = new Date(now)
    yesterday.setDate(now.getDate() - 1)
    if (date.toDateString() === now.toDateString()) return t('comments.today', { time })
    if (date.toDateString() === yesterday.toDateString()) return t('comments.yesterday', { time })
    return format.dateTime(date, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
  }

  return (
    <section aria-labelledby={`task-${taskId}-comments`} className="flex flex-col gap-4">
      <div className="flex items-center justify-between border-b border-linen pb-2">
        <h3 id={`task-${taskId}-comments`} className="text-xs font-medium tracking-[0.15em] uppercase">
          {t('comments.title')}
        </h3>
        {comments && comments.length > 0 && (
          <span className="inline-flex items-center gap-1.5 text-xs text-charcoal/70 tabular-nums">
            <Icon name="chatDots" />
            {comments.length}
          </span>
        )}
      </div>

      {comments === null && !error ? (
        <div className="space-y-4" aria-busy="true" aria-label={t('comments.loading')}>
          {[0, 1].map((k) => (
            <div key={k} className="flex gap-3">
              <span className="size-7 shrink-0 animate-pulse rounded-full bg-linen" />
              <span className="flex-1 space-y-2">
                <span className="block h-3 w-32 animate-pulse bg-linen" />
                <span className="block h-3 w-full animate-pulse bg-linen" />
              </span>
            </div>
          ))}
        </div>
      ) : comments && comments.length === 0 ? (
        <p className="text-sm text-charcoal/70 italic">{t('comments.empty')}</p>
      ) : (
        <ul className="space-y-5">
          <AnimatePresence initial={false}>
            {comments?.map((c) => {
              const mine = c.author?.id === me.id
              return (
                <motion.li
                  key={c.id}
                  id={`comment-${c.id}`}
                  layout="position"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: c.id < 0 ? 0.6 : 1, y: 0 }}
                  exit={{ opacity: 0, transition: { duration: 0.15 } }}
                  aria-busy={c.id < 0 || undefined}
                  className="group/comment flex gap-3"
                >
                  <Avatar person={c.author} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                        <span className="text-sm font-medium">{c.author?.name || t('comments.unknown')}</span>
                        <time dateTime={c.createdAt} className="text-xs text-charcoal/60">
                          {when(c.createdAt)}
                        </time>
                      </p>
                      {c.id > 0 && (
                        <div className="-mt-1.5 flex shrink-0 items-center">
                          <Popover label={t('comments.react')} button={<Icon name="smiley" className="text-base" />} buttonClassName={hoverAction} align="end" panelClassName="w-auto">
                            {(close) => (
                              <div className="flex gap-0.5">
                                {COMMENT_REACTIONS.map((emoji) => (
                                  <button
                                    key={emoji}
                                    type="button"
                                    onClick={() => {
                                      react(c, emoji)
                                      close()
                                    }}
                                    className="flex size-9 items-center justify-center text-lg transition hover:scale-110 hover:bg-linen focus-visible:outline-2 focus-visible:outline-gold"
                                  >
                                    {emoji}
                                  </button>
                                ))}
                              </div>
                            )}
                          </Popover>
                          <Popover label={t('comments.actions')} button={<Icon name="dotsThree" className="text-base" />} buttonClassName={hoverAction} align="end" panelClassName="w-44">
                            {(close) => (
                              <>
                                <MenuButton icon="copy" onClick={() => {
                                    copy(c.body, t('comments.copied'))
                                    close()
                                  }}>
                                  {t('comments.copyText')}
                                </MenuButton>
                                <MenuButton
                                  icon="link"
                                  onClick={() => {
                                    const url = new URL(window.location.href)
                                    url.searchParams.set('task', String(taskId))
                                    url.hash = `comment-${c.id}`
                                    copy(url.toString(), t('comments.linkCopied'))
                                    close()
                                  }}
                                >
                                  {t('comments.copyLink')}
                                </MenuButton>
                                {mine && (
                                  <MenuButton icon="trash" danger onClick={() => {
                                      remove(c)
                                      close()
                                    }}>
                                    {t('comments.delete')}
                                  </MenuButton>
                                )}
                              </>
                            )}
                          </Popover>
                        </div>
                      )}
                    </div>
                    <p className="text-sm break-words whitespace-pre-wrap">{c.body}</p>
                    {c.reactions.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2">
                        {c.reactions.map((r) => {
                          const reacted = r.userIds.includes(me.id)
                          const names = r.userIds.map((id) => nameOf.get(id) ?? '?').join(', ')
                          return (
                            <button
                              key={r.emoji}
                              type="button"
                              title={names}
                              aria-label={t('comments.reactedBy', { emoji: r.emoji, names })}
                              aria-pressed={reacted}
                              onClick={() => react(c, r.emoji)}
                              className={`flex min-h-7 items-center gap-1 rounded-full border px-2 text-xs transition ${
                                reacted ? 'border-sage bg-sage-soft text-sage-dark' : 'border-transparent bg-linen hover:border-gold/50'
                              }`}
                            >
                              <span aria-hidden="true">{r.emoji}</span>
                              {r.userIds.length > 1 && <span className="font-medium tabular-nums">{r.userIds.length}</span>}
                            </button>
                          )
                        })}
                      </div>
                    )}
                  </div>
                </motion.li>
              )
            })}
          </AnimatePresence>
        </ul>
      )}

      <p role="status" className="min-h-0 text-xs text-sage empty:hidden">
        {copied}
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}

      <form
        className="flex items-center gap-2 pt-1"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <Avatar person={me} />
        <div className="flex min-h-11 flex-1 items-center rounded-full border border-charcoal/20 bg-white pr-1 pl-4 transition focus-within:border-sage focus-within:ring-3 focus-within:ring-sage/20">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={t('comments.placeholder')}
            aria-label={t('comments.placeholder')}
            maxLength={5000}
            className="min-w-0 flex-1 bg-transparent text-sm placeholder:text-charcoal/50 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label={t('comments.send')}
            className="flex size-9 items-center justify-center rounded-full text-sage transition hover:bg-sage-soft disabled:opacity-40"
          >
            <Icon name="send" />
          </button>
        </div>
      </form>
    </section>
  )
}

function MenuButton({
  icon,
  danger = false,
  onClick,
  children,
}: {
  icon: 'copy' | 'link' | 'trash'
  danger?: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-9 w-full items-center gap-2 px-2 text-left text-sm transition hover:bg-linen/70 focus-visible:bg-linen focus-visible:outline-none ${danger ? 'text-red-800' : ''}`}
    >
      <Icon name={icon} />
      {children}
    </button>
  )
}
