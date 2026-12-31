'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'

import { Icon } from '@/components/ui/Icon'
import { Link } from '@/i18n/navigation'
import { optionLabel } from '@/i18n/options'
import { checkSeating, isMinor, isSeatable, kidsTableIds, seatsNeeded, type ChildSeating, type SeatingIssue } from '@/lib/seating/arrange'
import { TABLE_SHAPES, type TableShape } from '@/lib/seating/constants'
import type { PlannerGuest, PlannerRule, PlannerTable } from '@/lib/seating/service'

import {
  addRuleAction,
  assignGuestsAction,
  autoArrangeAction,
  createTableAction,
  deleteRuleAction,
  deleteTableAction,
  updateTableAction,
} from './actions'
import { FloorPlan, GUEST_DRAG_TYPE, initials, readDraggedGuests, SIDE_STYLE } from './FloorPlan'
import { AutoArrangePanel, RulesPanel, SHAPE_ICON, TablePanel } from './SeatingPanels'

type Toast = { id: number; text: string; tone: 'info' | 'error' }

const toolBase = 'inline-flex min-h-10 items-center gap-1.5 border px-3 text-[11px] tracking-[0.12em] uppercase transition-colors active:scale-[0.97] disabled:opacity-50'
const toolBtn = `${toolBase} border-linen bg-white hover:border-gold/60`
const toolPrimary = `${toolBase} border-charcoal bg-charcoal text-ivory hover:border-sage hover:bg-sage`

export function SeatingPlanner({
  weddingId,
  initialTables,
  initialGuests,
  initialRules,
}: {
  weddingId: number
  initialTables: PlannerTable[]
  initialGuests: PlannerGuest[]
  initialRules: PlannerRule[]
}) {
  const t = useTranslations('Seating')
  const tOpt = useTranslations('Options')
  const [tables, setTables] = useState(initialTables)
  const [guests, setGuests] = useState(initialGuests)
  const [rules, setRules] = useState(initialRules)
  const [selectedTableId, setSelectedTableId] = useState<number | null>(null)
  const [picked, setPicked] = useState<number[]>([])
  const [search, setSearch] = useState('')
  const [showRules, setShowRules] = useState(false)
  const [showAuto, setShowAuto] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [autoBusy, setAutoBusy] = useState(false)
  const [toast, setToast] = useState<Toast | null>(null)
  const [unseatOver, setUnseatOver] = useState(false)
  const saveTimers = useRef(new Map<number, ReturnType<typeof setTimeout>>())

  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => setToast(null), 6000)
    return () => clearTimeout(id)
  }, [toast])

  const say = (text: string, tone: Toast['tone'] = 'info') => setToast((cur) => ({ id: (cur?.id ?? 0) + 1, text, tone }))

  /* ---------- derived ---------- */
  const seatable = guests.filter(isSeatable)
  const assignments = Object.fromEntries(guests.map((g) => [g.id, g.tableId]))
  const issues = checkSeating({ guests, tables, rules, assignments })
  const troubledTables = new Set(issues.flatMap((i) => (i.kind === 'together' ? [] : [i.tableId])))
  const needSeat = seatable.filter((g) => seatsNeeded(g) > 0)
  const seatedCount = needSeat.filter((g) => g.tableId !== null).length
  const totalSeats = tables.reduce((n, x) => n + x.seats, 0)
  const unseated = seatable.filter((g) => g.tableId === null)
  const q = search.trim().toLowerCase()
  const visible = unseated.filter((g) => !q || g.name.toLowerCase().includes(q) || g.group?.toLowerCase().includes(q))
  const groups = new Map<string, PlannerGuest[]>()
  for (const g of visible) {
    const key = g.group?.trim() || ''
    groups.set(key, [...(groups.get(key) ?? []), g])
  }
  const groupEntries = [...groups.entries()].sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)))
  const selectedTable = tables.find((x) => x.id === selectedTableId) ?? null
  const nameOf = (id: number) => guests.find((g) => g.id === id)?.name ?? '?'
  const tableName = (id: number) => tables.find((x) => x.id === id)?.name ?? '?'

  /* ---------- writes (optimistic, rolled back on failure) ---------- */
  const assign = async (ids: number[], tableId: number | null) => {
    const changes = ids.filter((id) => guests.find((g) => g.id === id)?.tableId !== tableId).map((guestId) => ({ guestId, tableId }))
    setPicked([])
    if (!changes.length) return
    const before = guests
    setGuests((gs) => gs.map((g) => (ids.includes(g.id) ? { ...g, tableId } : g)))
    const res = await assignGuestsAction({ weddingId, changes })
    if (!res.ok) {
      setGuests(before)
      say(res.error, 'error')
    }
  }

  const addTable = async (shape: TableShape) => {
    setShowAdd(false)
    const res = await createTableAction({ weddingId, shape })
    if (!res.ok) return say(res.error, 'error')
    setTables((ts) => [...ts, res.table])
    setSelectedTableId(res.table.id)
  }

  const patchTable = async (id: number, patch: Partial<Pick<PlannerTable, 'name' | 'shape' | 'seats' | 'rotation' | 'x' | 'y'>>) => {
    const before = tables
    setTables((ts) => ts.map((x) => (x.id === id ? { ...x, ...patch } : x)))
    const res = await updateTableAction({ weddingId, id, patch })
    if (!res.ok) {
      setTables(before)
      say(res.error, 'error')
    }
  }

  const moveTable = (id: number, x: number, y: number, commit: boolean) => {
    setTables((ts) => ts.map((tb) => (tb.id === id ? { ...tb, x, y } : tb)))
    if (!commit) return
    // Debounced: arrow-key nudges and quick drags save once
    const timers = saveTimers.current
    clearTimeout(timers.get(id))
    timers.set(
      id,
      setTimeout(async () => {
        timers.delete(id)
        const res = await updateTableAction({ weddingId, id, patch: { x, y } })
        if (!res.ok) say(res.error, 'error')
      }, 400),
    )
  }

  const removeTable = async (id: number) => {
    const before = { tables, guests }
    setSelectedTableId(null)
    setTables((ts) => ts.filter((x) => x.id !== id))
    setGuests((gs) => gs.map((g) => (g.tableId === id ? { ...g, tableId: null } : g)))
    const res = await deleteTableAction({ weddingId, id })
    if (!res.ok) {
      setTables(before.tables)
      setGuests(before.guests)
      say(res.error, 'error')
    }
  }

  const runAuto = async (mode: 'fill' | 'all', children: ChildSeating, addTablesIfNeeded: boolean) => {
    setAutoBusy(true)
    const res = await autoArrangeAction({ weddingId, mode, children, addTablesIfNeeded })
    setAutoBusy(false)
    if (!res.ok) return say(res.error, 'error')
    setShowAuto(false)
    setGuests(res.guests)
    setTables(res.tables)
    const parts = [t('autoDone', { moved: res.moved })]
    if (res.tablesAdded) parts.push(t('autoTablesAdded', { count: res.tablesAdded }))
    if (res.unseated) parts.push(t('autoUnseated', { count: res.unseated }))
    if (res.splitParties) parts.push(t('autoSplit', { count: res.splitParties }))
    if (res.kidsTables.length) parts.push(t('autoKidsTables', { count: res.kidsTables.length, names: res.kidsTables.map((id) => res.tables.find((x) => x.id === id)?.name).join(', ') }))
    if (res.kidsTableSkipped === 'tooFew') parts.push(t('autoKidsTooFew'))
    if (res.kidsTableSkipped === 'noRoom') parts.push(t('autoKidsNoRoom', { count: res.kidsWithFamily }))
    if (res.ungroupedChildren) parts.push(t('autoKidsUngrouped', { count: res.ungroupedChildren }))
    say(parts.join(' · '))
  }

  const addRule = async (a: number, b: number, type: 'together' | 'apart') => {
    const res = await addRuleAction({ weddingId, a, b, type })
    if (!res.ok) {
      say(res.error, 'error')
      return false
    }
    setRules((rs) => [...rs, res.rule])
    return true
  }

  const deleteRule = async (id: number) => {
    const before = rules
    setRules((rs) => rs.filter((r) => r.id !== id))
    const res = await deleteRuleAction({ weddingId, id })
    if (!res.ok) {
      setRules(before)
      say(res.error, 'error')
    }
  }

  const onTableClick = (id: number) => {
    if (picked.length) void assign(picked, id)
    else setSelectedTableId((cur) => (cur === id ? null : id))
  }

  const togglePick = (ids: number[]) =>
    setPicked((cur) => (ids.every((id) => cur.includes(id)) ? cur.filter((id) => !ids.includes(id)) : [...new Set([...cur, ...ids])]))

  const issueText = (i: SeatingIssue) =>
    i.kind === 'overCapacity'
      ? t('issues.overCapacity', { table: tableName(i.tableId), used: i.used, seats: i.seats })
      : i.kind === 'apart'
        ? t('issues.apart', { a: nameOf(i.a), b: nameOf(i.b), table: tableName(i.tableId) })
        : i.kind === 'together'
          ? t('issues.together', { a: nameOf(i.a), b: nameOf(i.b) })
          : t('issues.childAlone', { name: nameOf(i.guest), table: tableName(i.tableId) })

  const pickedSeated = picked.some((id) => guests.find((g) => g.id === id)?.tableId != null)

  return (
    <div className="mt-6">
      {/* Toolbar */}
      <div className="relative flex flex-wrap items-center gap-2">
        <div className="relative">
          <button type="button" aria-expanded={showAdd} onClick={() => setShowAdd((v) => !v)} className={toolPrimary}>
            <Icon name="plus" />
            {t('addTable')}
          </button>
          <AnimatePresence>
            {showAdd && (
              <motion.ul
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="absolute top-full left-0 z-40 mt-2 w-44 border border-linen bg-white py-1 shadow-[0_18px_50px_-24px_rgba(44,42,41,0.55)]"
              >
                {TABLE_SHAPES.map((shape) => (
                  <li key={shape}>
                    <button type="button" onClick={() => addTable(shape)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-ivory">
                      <Icon name={SHAPE_ICON[shape]} className="text-gold" />
                      {t(`shapes.${shape}`)}
                    </button>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
        {/* On phones the panel lines up with the toolbar, so it stays on screen */}
        <div className="sm:relative">
          <button type="button" aria-expanded={showAuto} onClick={() => setShowAuto((v) => !v)} className={toolBtn} disabled={!guests.length}>
            <Icon name="magicWand" className="text-gold" />
            {t('autoArrange')}
          </button>
          <AnimatePresence>{showAuto && (
              <AutoArrangePanel
                busy={autoBusy}
                hasChildren={seatable.some((g) => g.type === 'Child')}
                hasKidsTable={kidsTableIds(guests, assignments).length > 0}
                onRun={runAuto}
                onClose={() => setShowAuto(false)}
              />
            )}</AnimatePresence>
        </div>
        <button type="button" onClick={() => setShowRules(true)} className={toolBtn}>
          <Icon name="linkBreak" />
          {t('rules')}
          {rules.length > 0 && <span className="ml-0.5 rounded-full bg-linen px-1.5 text-[10px] tabular-nums">{rules.length}</span>}
        </button>
        <Link href="/dashboard/seating/print" className={toolBtn}>
          <Icon name="printer" />
          {t('print')}
        </Link>
        <div className="ml-auto text-right text-xs text-charcoal/70">
          <p className="font-medium text-charcoal tabular-nums">{t('stats', { seated: seatedCount, total: needSeat.length })}</p>
          <p className="tabular-nums">{t('seatsStat', { seats: totalSeats, tables: tables.length })}</p>
        </div>
      </div>

      {/* Progress */}
      <div className="mt-3 h-1 overflow-hidden bg-linen" aria-hidden="true">
        <motion.div className="h-full bg-sage" initial={false} animate={{ width: `${needSeat.length ? (seatedCount / needSeat.length) * 100 : 0}%` }} transition={{ type: 'spring', stiffness: 120, damping: 20 }} />
      </div>

      {/* Issues */}
      <AnimatePresence initial={false}>
        {issues.length > 0 && (
          <motion.details
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 border-l-2 border-amber-600/70 bg-amber-50/70 px-4 py-2 text-sm text-amber-950"
          >
            <summary className="flex cursor-pointer items-center gap-2 font-medium">
              <Icon name="warning" />
              {t('issues.title', { count: issues.length })}
            </summary>
            <ul className="mt-2 space-y-1 pb-1">
              {issues.map((i, n) => (
                <li key={n}>
                  {'tableId' in i ? (
                    <button type="button" onClick={() => setSelectedTableId(i.tableId)} className="text-left underline decoration-amber-600/40 underline-offset-2 hover:decoration-amber-700">
                      {issueText(i)}
                    </button>
                  ) : (
                    issueText(i)
                  )}
                </li>
              ))}
            </ul>
          </motion.details>
        )}
      </AnimatePresence>

      {/* Picking banner */}
      <AnimatePresence>
        {picked.length > 0 && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="sticky top-16 z-20 lg:top-3 lg:z-30 mt-3 flex flex-wrap items-center gap-3 border border-gold/50 bg-gold/10 px-4 py-2.5 text-sm backdrop-blur-md"
          >
            <Icon name="handTap" className="text-gold" />
            <span className="flex-1">{t('picking', { count: picked.length, name: nameOf(picked[0]!) })}</span>
            {pickedSeated && (
              <button type="button" onClick={() => assign(picked, null)} className="text-xs tracking-[0.12em] uppercase hover:text-sage">
                {t('dropToUnseat')}
              </button>
            )}
            <button type="button" onClick={() => setPicked([])} className="text-xs tracking-[0.12em] uppercase hover:text-sage">
              {t('cancel')}
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      <div className={`mt-4 grid grid-cols-1 items-start gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] ${selectedTable ? 'xl:grid-cols-[17rem_minmax(0,1fr)_19rem]' : ''}`}>
        {/* Unseated guests */}
        <section
          aria-labelledby="unseated-heading"
          onDragOver={(e) => {
            if (e.dataTransfer.types.includes(GUEST_DRAG_TYPE)) {
              e.preventDefault()
              setUnseatOver(true)
            }
          }}
          onDragLeave={() => setUnseatOver(false)}
          onDrop={(e) => {
            e.preventDefault()
            setUnseatOver(false)
            const ids = readDraggedGuests(e)
            if (ids.length) void assign(ids, null)
          }}
          className={`flex max-h-72 flex-col border bg-white transition-colors lg:max-h-[calc(100vh-12rem)] ${unseatOver ? 'border-gold bg-gold/5' : 'border-linen'}`}
        >
          <div className="border-b border-linen p-3">
            <h2 id="unseated-heading" className="flex items-center justify-between text-[11px] font-medium tracking-[0.2em] text-sage uppercase">
              {t('unseated')}
              <motion.span key={unseated.length} initial={{ scale: 1.4 }} animate={{ scale: 1 }} className="rounded-full bg-linen px-2 py-0.5 text-[10px] text-charcoal tabular-nums">
                {t('unseatedCount', { count: unseated.length })}
              </motion.span>
            </h2>
            <label className="relative mt-2 block">
              <span className="sr-only">{t('search')}</span>
              <Icon name="search" className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-charcoal/45" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('search')}
                className="min-h-9 w-full border border-linen bg-ivory/60 py-1.5 pr-2 pl-8 text-sm focus:border-gold/60 focus:outline-none"
              />
            </label>
            <p className="mt-2 text-[11px] leading-snug text-charcoal/60">{t('pickHint')}</p>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {guests.length === 0 ? (
              <p className="text-sm text-charcoal/70">
                {t('noGuests')}{' '}
                <Link href="/dashboard/guests" className="text-sage underline hover:text-gold">
                  {t('addGuests')}
                </Link>
              </p>
            ) : unseated.length === 0 ? (
              <motion.p initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="flex items-center gap-2 text-sm text-sage-dark">
                <Icon name="checkCircle" />
                {t('allSeated')}
              </motion.p>
            ) : (
              <div className="space-y-4">
                {groupEntries.map(([group, members]) => {
                  const ids = members.map((m) => m.id)
                  return (
                    <div key={group || '—'}>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <h3
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData(GUEST_DRAG_TYPE, JSON.stringify(ids))
                            e.dataTransfer.effectAllowed = 'move'
                          }}
                          className="flex min-w-0 cursor-grab items-center gap-1 text-xs font-medium text-charcoal/80"
                        >
                          <Icon name="dragHandle" className="shrink-0 text-charcoal/35" />
                          <span className="truncate">{group || t('noGroup')}</span>
                        </h3>
                        {group && members.length > 1 && (
                          <button type="button" onClick={() => togglePick(ids)} className="shrink-0 text-[10px] tracking-[0.1em] text-sage uppercase hover:text-gold">
                            {t('seatGroup', { count: members.length })}
                          </button>
                        )}
                      </div>
                      <ul className="flex flex-wrap gap-1.5">
                        <AnimatePresence initial={false}>
                          {members.map((g) => {
                            const isPicked = picked.includes(g.id)
                            return (
                              <motion.li key={g.id} layout initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }}>
                                <button
                                  type="button"
                                  draggable
                                  aria-pressed={isPicked}
                                  onClick={() => togglePick([g.id])}
                                  onDragStart={(e) => {
                                    e.dataTransfer.setData(GUEST_DRAG_TYPE, JSON.stringify(isPicked ? picked : [g.id]))
                                    e.dataTransfer.effectAllowed = 'move'
                                  }}
                                  title={[isMinor(g) ? optionLabel(tOpt, 'guestType', g.type) : '', g.rsvp === 'Pending' ? t('pending') : '', seatsNeeded(g) === 0 ? t('infant') : '', g.dietary ?? ''].filter(Boolean).join(' · ') || undefined}
                                  className={`inline-flex min-h-8 cursor-grab items-center gap-1.5 border py-1 pr-2.5 pl-1 text-xs transition-all active:cursor-grabbing ${
                                    isPicked ? 'border-gold bg-gold/15 shadow-[0_0_0_2px_rgba(134,104,58,0.25)]' : 'border-linen bg-white hover:border-gold/60'
                                  } ${g.rsvp === 'Pending' ? 'border-dashed' : ''}`}
                                >
                                  <span className={`flex size-6 items-center justify-center rounded-full border text-[9px] ${SIDE_STYLE[g.side ?? ''] ?? 'border-charcoal/20 bg-white'}`}>
                                    {initials(g.name)}
                                  </span>
                                  <span className="max-w-[9rem] truncate">{g.name}</span>
                                  {isMinor(g) && <span className="text-[10px] text-charcoal/60">{optionLabel(tOpt, 'guestType', g.type)}</span>}
                                </button>
                              </motion.li>
                            )
                          })}
                        </AnimatePresence>
                      </ul>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </section>

        {/* Floor plan */}
        <FloorPlan
          tables={tables}
          guests={guests}
          selectedTableId={selectedTableId}
          picking={picked.length > 0}
          troubledTables={troubledTables}
          onSelectTable={onTableClick}
          onMoveTable={moveTable}
          onDropGuests={(ids, tableId) => void assign(ids, tableId)}
          onPickGuest={(id) => togglePick([id])}
        />

        {/* Selected table: side column on wide screens, bottom sheet otherwise */}
        <div className={selectedTable ? 'hidden xl:block' : 'hidden'}>
          <AnimatePresence mode="wait">
            {selectedTable && (
              <TablePanel
                key={selectedTable.id}
                table={selectedTable}
                tables={tables}
                guests={guests}
                onChange={(patch) => patchTable(selectedTable.id, patch)}
                onDelete={() => removeTable(selectedTable.id)}
                onUnseat={(id) => assign([id], null)}
                onMove={(id, tableId) => assign([id], tableId)}
                onClose={() => setSelectedTableId(null)}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      <AnimatePresence>
        {selectedTable && (
          <motion.div
            key="sheet"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 360, damping: 36 }}
            className="fixed inset-x-0 bottom-16 z-40 max-h-[70vh] overflow-y-auto shadow-[0_-18px_50px_-24px_rgba(44,42,41,0.55)] lg:bottom-0 lg:left-auto lg:w-96 xl:hidden"
          >
            <TablePanel
              key={selectedTable.id}
              table={selectedTable}
              tables={tables}
              guests={guests}
              onChange={(patch) => patchTable(selectedTable.id, patch)}
              onDelete={() => removeTable(selectedTable.id)}
              onUnseat={(id) => assign([id], null)}
              onMove={(id, tableId) => assign([id], tableId)}
              onClose={() => setSelectedTableId(null)}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showRules && <RulesPanel guests={guests} rules={rules} onAdd={addRule} onDelete={deleteRule} onClose={() => setShowRules(false)} />}
      </AnimatePresence>

      {/* Toasts */}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-6">
        <AnimatePresence>
          {toast && (
            <motion.p
              key={toast.id}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8 }}
              className={`pointer-events-auto flex max-w-xl items-center gap-2 px-4 py-3 text-sm shadow-lg ${toast.tone === 'error' ? 'bg-red-900 text-white' : 'bg-charcoal text-ivory'}`}
            >
              <Icon name={toast.tone === 'error' ? 'warning' : 'sparkle'} className={toast.tone === 'error' ? '' : 'text-gold'} />
              {toast.text}
            </motion.p>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}
