import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  PART_ALIGNS,
  PART_BORDERS,
  PART_FONTS,
  type Card,
  type Part,
  type PartType,
  type Stack,
} from '../types'
import CardScreen from './CardScreen'
import Player from './Player'
import ScriptEditor from './ScriptEditor'
import { useScale } from '../hooks/useScale'
import { BACKGROUNDS } from '../lib/backgrounds'
import {
  addCard, addPart, commit, createHistory, deleteCard, deletePart, duplicateCard, duplicatePart,
  endLive, isPartNameFree, moveCard, redo, setLive, setStartCard, undo, updateCard, updatePart,
  updateStack, type History, type PartPatch,
} from '../lib/edit'
import { checkStack, type HealthIssue } from '../lib/health'
import { MIN_PART_SIZE, cloneStack } from '../lib/model'
import { createSession } from '../lib/script'
import { shareUrl } from '../lib/share'
import { SPRITE_NAMES } from '../lib/sprites'
import { downloadStack, trySaveStack } from '../lib/storage'
import '../styles/player.css'
import '../styles/editor.css'

type Mode = 'move' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
const HANDLES: Mode[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']
const PART_LABELS: Record<PartType, string> = { button: 'Button', field: 'Field', text: 'Text', rect: 'Rectangle', art: 'Art' }
type Geometry = { x: number; y: number; w: number; h: number }

interface DragState {
  mode: Mode
  startX: number
  startY: number
  orig: Geometry
  partId: string
  cardId: string
  before: Stack
}

function dragGeometry(mode: Mode, o: Geometry, dx: number, dy: number): Geometry {
  if (mode === 'move') return { ...o, x: o.x + dx, y: o.y + dy }
  let { x, y, w, h } = o
  if (mode.includes('e')) w = o.w + dx
  if (mode.includes('s')) h = o.h + dy
  if (mode.includes('w')) {
    w = o.w - dx
    x = o.x + dx
  }
  if (mode.includes('n')) {
    h = o.h - dy
    y = o.y + dy
  }
  if (w < MIN_PART_SIZE) {
    if (mode.includes('w')) x = o.x + o.w - MIN_PART_SIZE
    w = MIN_PART_SIZE
  }
  if (h < MIN_PART_SIZE) {
    if (mode.includes('n')) y = o.y + o.h - MIN_PART_SIZE
    h = MIN_PART_SIZE
  }
  return { x, y, w, h }
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')

type SaveState = 'saved' | 'pending' | 'failed'
type Tab = 'part' | 'card' | 'stack'

interface Props {
  stack: Stack
}

export default function Editor({ stack: initial }: Props) {
  const [history, setHistory] = useState<History>(() => createHistory(cloneStack(initial)))
  const [cardId, setCardId] = useState(initial.startCardId)
  const [partId, setPartId] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('card')
  const [playtest, setPlaytest] = useState(0)
  const [save, setSave] = useState<SaveState>('saved')
  const [notice, setNotice] = useState('')

  const stack = history.present
  const health = useMemo(() => checkStack(stack), [stack])
  const card: Card = stack.cards.find((c) => c.id === cardId) ?? stack.cards[0]
  const part = card.parts.find((p) => p.id === partId) ?? null

  const frameRef = useRef<HTMLDivElement>(null)
  const scale = useScale(frameRef, CANVAS_WIDTH)
  const drag = useRef<DragState | null>(null)

  const edit = useCallback((fn: (s: Stack) => Stack, key?: string) => {
    setHistory((h) => commit(h, fn(h.present), key ?? null))
  }, [])

  // Autosave 500ms after the last change; flush on unmount and page hide.
  const lastSaved = useRef(stack)
  const latest = useRef(stack)
  latest.current = stack
  useEffect(() => {
    if (stack === lastSaved.current) return
    setSave('pending')
    const t = window.setTimeout(() => {
      lastSaved.current = stack
      setSave(trySaveStack(stack) ? 'saved' : 'failed')
    }, 500)
    return () => window.clearTimeout(t)
  }, [stack])
  useEffect(() => {
    const flush = () => {
      if (latest.current !== lastSaved.current) {
        lastSaved.current = latest.current
        trySaveStack(latest.current)
      }
    }
    window.addEventListener('pagehide', flush)
    return () => {
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [])

  const flash = (msg: string) => {
    setNotice(msg)
    window.setTimeout(() => setNotice(''), 2500)
  }

  // ----- actions -----
  const doUndo = useCallback(() => setHistory((h) => undo(h)), [])
  const doRedo = useCallback(() => setHistory((h) => redo(h)), [])

  const selectPart = (id: string | null) => {
    setPartId(id)
    if (id) setTab('part')
  }

  const addNewPart = (type: PartType) => {
    const r = addPart(stack, card.id, type)
    edit(() => r.stack)
    selectPart(r.partId)
  }
  const duplicateSelected = useCallback(() => {
    if (!part) return
    const r = duplicatePart(stack, card.id, part.id)
    edit(() => r.stack)
    setPartId(r.partId)
  }, [stack, card.id, part, edit])
  const deleteSelected = useCallback(() => {
    if (!part) return
    edit((s) => deletePart(s, card.id, part.id))
    setPartId(null)
  }, [card.id, part, edit])
  const patchPart = (patch: PartPatch, key?: string) => {
    if (part) edit((s) => updatePart(s, card.id, part.id, patch), key && `${key}-${part.id}`)
  }

  const selectCard = (id: string) => {
    setCardId(id)
    setPartId(null)
    setTab('card')
  }
  const focusIssue = (issue: HealthIssue) => {
    if (!issue.cardId) return
    selectCard(issue.cardId)
    if (issue.partId) selectPart(issue.partId)
  }

  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (isTyping(e.target) || !(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase()
      if (k === 'z') {
        e.preventDefault()
        if (e.shiftKey) doRedo()
        else doUndo()
      } else if (k === 'y') {
        e.preventDefault()
        doRedo()
      } else if (k === 'd' && part) {
        e.preventDefault()
        duplicateSelected()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [doUndo, doRedo, duplicateSelected, part])

  // ----- canvas interaction -----
  const startDrag = (e: PointerEvent<HTMLElement>, p: Part, mode: Mode) => {
    e.stopPropagation()
    selectPart(p.id)
    frameRef.current?.focus()
    if (p.locked || e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      orig: { x: p.x, y: p.y, w: p.w, h: p.h },
      partId: p.id,
      cardId: card.id,
      before: stack,
    }
  }
  const moveDrag = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d) return
    const dx = Math.round((e.clientX - d.startX) / scale)
    const dy = Math.round((e.clientY - d.startY) / scale)
    const g = dragGeometry(d.mode, d.orig, dx, dy)
    setHistory((h) => setLive(h, updatePart(h.present, d.cardId, d.partId, g)))
  }
  const endDrag = () => {
    const d = drag.current
    if (!d) return
    drag.current = null
    setHistory((h) => endLive(h, d.before))
  }

  const onStageKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isTyping(e.target) || !part) return
    const step = e.shiftKey ? 10 : 1
    const moves: Record<string, [number, number]> = {
      ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step],
    }
    const m = moves[e.key]
    if (m) {
      e.preventDefault()
      if (!part.locked) patchPart({ x: part.x + m[0], y: part.y + m[1] }, 'nudge')
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault()
      deleteSelected()
    } else if (e.key === 'Escape') {
      setPartId(null)
    }
  }

  const share = async () => {
    const url = shareUrl(stack)
    try {
      await navigator.clipboard.writeText(url)
      flash('Link copied.')
    } catch {
      window.prompt('Copy this link', url)
    }
  }

  if (playtest > 0) {
    return <Player key={playtest} stack={stack} onExit={() => setPlaytest(0)} />
  }

  const cardIndex = stack.cards.findIndex((c) => c.id === card.id)

  return (
    <main className="editor">
      <header className="editor-top">
        <a className="btn" href="#/">← Library</a>
        <h1 className="display editor-title">{stack.title}</h1>
        <span className={`save-state save-${save}`} role="status">
          {save === 'saved' && 'Saved'}
          {save === 'pending' && 'Saving…'}
          {save === 'failed' && 'Could not save. Export JSON to keep your work.'}
        </span>
        <span className="editor-spacer" />
        <button type="button" className="btn" onClick={doUndo} disabled={history.past.length === 0}>Undo</button>
        <button type="button" className="btn" onClick={doRedo} disabled={history.future.length === 0}>Redo</button>
        <button type="button" className="btn" onClick={() => setPlaytest((n) => n + 1)}>Playtest ▶</button>
        <button type="button" className="btn" onClick={() => downloadStack(stack)}>Export JSON</button>
        <button type="button" className="btn" onClick={share}>Share link</button>
        <span className="editor-notice" aria-live="polite">{notice}</span>
      </header>

      <aside className="editor-cards" aria-label="Cards">
        <h2 className="insp-heading">Cards</h2>
        <ol className="card-list">
          {stack.cards.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className={`card-item${c.id === card.id ? ' selected' : ''}`}
                onClick={() => selectCard(c.id)}
                aria-current={c.id === card.id}
              >
                <span aria-hidden>{c.id === stack.startCardId ? '★' : ' '}</span> {c.name}
              </button>
            </li>
          ))}
        </ol>
        <div className="btn-row">
          <button type="button" className="btn" onClick={() => { const r = addCard(stack, card.id); edit(() => r.stack); selectCard(r.cardId) }}>+ Add</button>
          <button type="button" className="btn" onClick={() => { const r = duplicateCard(stack, card.id); edit(() => r.stack); selectCard(r.cardId) }}>Duplicate</button>
          <button type="button" className="btn" disabled={stack.cards.length <= 1} onClick={() => { const r = deleteCard(stack, card.id); edit(() => r.stack); selectCard(r.cardId) }}>Delete</button>
          <button type="button" className="btn" disabled={cardIndex <= 0} aria-label="Move card up" onClick={() => edit((s) => moveCard(s, card.id, -1))}>↑</button>
          <button type="button" className="btn" disabled={cardIndex >= stack.cards.length - 1} aria-label="Move card down" onClick={() => edit((s) => moveCard(s, card.id, 1))}>↓</button>
          <button type="button" className="btn" disabled={stack.startCardId === card.id} onClick={() => edit((s) => setStartCard(s, card.id))}>Set as start</button>
        </div>

        <h2 className="insp-heading">Parts on this card</h2>
        {card.parts.length === 0 && <p className="insp-hint">No parts yet.</p>}
        <ul className="card-list">
          {card.parts.map((p) => (
            <li key={p.id}>
              <button type="button" className={`card-item${p.id === partId ? ' selected' : ''}`} onClick={() => selectPart(p.id)}>
                {p.locked ? '🔒 ' : ''}{p.name} <span className="dim">({p.type}{p.visible ? '' : ', hidden'})</span>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="editor-stage" aria-label="Canvas">
        <div className="btn-row">
          {(Object.keys(PART_LABELS) as PartType[]).map((t) => (
            <button key={t} type="button" className="btn" onClick={() => addNewPart(t)}>+ {PART_LABELS[t]}</button>
          ))}
          <span className="editor-spacer" />
          <button type="button" className="btn" disabled={!part} onClick={duplicateSelected}>Duplicate</button>
          <button type="button" className="btn" disabled={!part} onClick={() => part && patchPart({ locked: !part.locked })}>{part?.locked ? 'Unlock' : 'Lock'}</button>
          <button type="button" className="btn" disabled={!part} onClick={deleteSelected}>Delete</button>
        </div>
        <div
          className="screen-frame stage-frame"
          ref={frameRef}
          style={{ height: CANVAS_HEIGHT * scale }}
          tabIndex={0}
          onKeyDown={onStageKey}
          aria-label="Card canvas. Arrow keys move the selected part, Delete removes it."
        >
          <CardScreen card={card} session={createSession(card.id)} scale={scale} locked showHidden>
            <div className="stage-overlay" onPointerDown={() => { setPartId(null); frameRef.current?.focus() }}>
              {card.parts.map((p) => (
                <div
                  key={p.id}
                  className={`hit${p.id === partId ? ' selected' : ''}${p.locked ? ' locked' : ''}`}
                  style={{ left: p.x, top: p.y, width: p.w, height: p.h }}
                  title={p.name}
                  onPointerDown={(e) => startDrag(e, p, 'move')}
                  onPointerMove={moveDrag}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                >
                  {p.id === partId && !p.locked &&
                    HANDLES.map((m) => (
                      <span
                        key={m}
                        className={`handle h-${m}`}
                        onPointerDown={(e) => startDrag(e, p, m)}
                        onPointerMove={moveDrag}
                        onPointerUp={endDrag}
                        onPointerCancel={endDrag}
                      />
                    ))}
                </div>
              ))}
            </div>
          </CardScreen>
        </div>
        <p className="insp-hint">
          Drag to move, drag the handles to resize. Arrows nudge (Shift = 10px). Ctrl+Z / Ctrl+Y undo and redo, Ctrl+D duplicates.
        </p>
      </section>

      <aside className="editor-inspector" aria-label="Inspector">
        <div className="tabs" role="tablist">
          {(['part', 'card', 'stack'] as Tab[]).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className={`tab${tab === t ? ' selected' : ''}`} onClick={() => setTab(t)}>
              {t[0].toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {tab === 'part' && (part ? <PartInspector card={card} part={part} patch={patchPart} /> : <p className="insp-hint">Select a part on the canvas.</p>)}

        {tab === 'card' && (
          <div className="insp">
            <Field label="Name">
              <input value={card.name} maxLength={120} onChange={(e) => edit((s) => updateCard(s, card.id, { name: e.target.value }), `cname-${card.id}`)} />
            </Field>
            <Field label="Background">
              <select value={card.background} onChange={(e) => edit((s) => updateCard(s, card.id, { background: e.target.value }))}>
                {Object.values(BACKGROUNDS).map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}
              </select>
            </Field>
            <ScriptEditor
              key={card.id}
              label="Card script"
              hint="Runs on openCard when the card appears."
              value={card.script}
              onChange={(v) => edit((s) => updateCard(s, card.id, { script: v }), `cscript-${card.id}`)}
            />
          </div>
        )}

        {tab === 'stack' && (
          <div className="insp">
            <Field label="Title">
              <input value={stack.title} maxLength={120} onChange={(e) => edit((s) => updateStack(s, { title: e.target.value }), 'title')} />
            </Field>
            <Field label="Author">
              <input value={stack.author} maxLength={120} onChange={(e) => edit((s) => updateStack(s, { author: e.target.value }), 'author')} />
            </Field>
            <Field label="Blurb">
              <textarea rows={3} value={stack.blurb} maxLength={500} onChange={(e) => edit((s) => updateStack(s, { blurb: e.target.value }), 'blurb')} />
            </Field>
            <Field label="Start card">
              <select value={stack.startCardId} onChange={(e) => edit((s) => setStartCard(s, e.target.value))}>
                {stack.cards.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <p className="insp-hint">{stack.cards.length} card{stack.cards.length === 1 ? '' : 's'}.</p>
            <section className="health" aria-label="Health">
              <h2 className="insp-heading">Health</h2>
              {health.issues.length === 0 ? (
                <p className="health-ok" role="status">All clear. No problems found.</p>
              ) : (
                <>
                  <p className="health-summary" role="status">
                    {health.errors} error{health.errors === 1 ? '' : 's'}, {health.warnings} warning{health.warnings === 1 ? '' : 's'}
                  </p>
                  <ul className="health-list">
                    {health.issues.map((issue, i) => (
                      <li key={`${issue.code}-${issue.cardId ?? ''}-${issue.partId ?? ''}-${issue.line ?? ''}-${i}`}>
                        {issue.cardId ? (
                          <button type="button" className={`health-item ${issue.severity}`} onClick={() => focusIssue(issue)}>
                            <span className="health-tag">{issue.severity === 'error' ? 'ERROR' : 'WARN'}</span> {issue.message}
                          </button>
                        ) : (
                          <span className={`health-item ${issue.severity}`}>
                            <span className="health-tag">{issue.severity === 'error' ? 'ERROR' : 'WARN'}</span> {issue.message}
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <p className="insp-hint">Checked {new Date(health.checkedAt).toLocaleTimeString()}.</p>
            </section>          </div>
        )}
      </aside>
    </main>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="insp-field">
      <span className="insp-label">{label}</span>
      {children}
    </label>
  )
}

/** Number input that tolerates half-typed values and commits only valid numbers. */
function NumField({ label, value, onCommit, min, max }: { label: string; value: number; onCommit: (n: number) => void; min?: number; max?: number }) {
  const [draft, setDraft] = useState(String(value))
  useEffect(() => {
    setDraft((d) => (Number(d) === value ? d : String(value)))
  }, [value])
  return (
    <Field label={label}>
      <input
        type="number"
        value={draft}
        min={min}
        max={max}
        onChange={(e) => {
          setDraft(e.target.value)
          const n = Number(e.target.value)
          if (e.target.value.trim() !== '' && Number.isFinite(n)) onCommit(n)
        }}
        onBlur={() => setDraft(String(value))}
      />
    </Field>
  )
}

function NameField({ card, part, onCommit }: { card: Card; part: Part; onCommit: (name: string) => void }) {
  const [draft, setDraft] = useState(part.name)
  useEffect(() => setDraft(part.name), [part.id, part.name])
  const ok = isPartNameFree(card, draft, part.id)
  return (
    <Field label="Name">
      <input
        value={draft}
        maxLength={120}
        aria-invalid={!ok}
        onChange={(e) => {
          setDraft(e.target.value)
          if (isPartNameFree(card, e.target.value, part.id)) onCommit(e.target.value)
        }}
        onBlur={() => setDraft(part.name)}
      />
      {!ok && <span className="insp-error">Name is empty or already used on this card.</span>}
    </Field>
  )
}

function PartInspector({ card, part, patch }: { card: Card; part: Part; patch: (p: PartPatch, key?: string) => void }) {
  const st = part.style
  return (
    <div className="insp">
      <p className="insp-hint">{PART_LABELS[part.type]}</p>
      <NameField card={card} part={part} onCommit={(name) => patch({ name }, 'name')} />

      {part.type === 'art' ? (
        <Field label="Sprite">
          <select value={part.content} onChange={(e) => patch({ content: e.target.value })}>
            {SPRITE_NAMES.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </Field>
      ) : part.type !== 'rect' ? (
        <Field label={part.type === 'field' ? 'Default text' : 'Content'}>
          <textarea rows={part.type === 'button' ? 2 : 4} value={part.content} maxLength={20000} onChange={(e) => patch({ content: e.target.value }, 'content')} />
        </Field>
      ) : null}

      <div className="insp-grid">
        <NumField label="X" value={part.x} onCommit={(x) => patch({ x }, 'geo')} />
        <NumField label="Y" value={part.y} onCommit={(y) => patch({ y }, 'geo')} />
        <NumField label="Width" value={part.w} onCommit={(w) => patch({ w }, 'geo')} />
        <NumField label="Height" value={part.h} onCommit={(h) => patch({ h }, 'geo')} />
      </div>

      <div className="insp-grid">
        <Field label="Font">
          <select value={st.font} onChange={(e) => patch({ style: { font: e.target.value as typeof st.font } })}>
            {PART_FONTS.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
        </Field>
        <NumField label="Size" value={st.size} min={MIN_FONT_SIZE} max={MAX_FONT_SIZE} onCommit={(size) => patch({ style: { size } }, 'size')} />
        <Field label="Align">
          <select value={st.align} onChange={(e) => patch({ style: { align: e.target.value as typeof st.align } })}>
            {PART_ALIGNS.map((a) => <option key={a} value={a}>{a}</option>)}
          </select>
        </Field>
        <Field label="Border">
          <select value={st.border} onChange={(e) => patch({ style: { border: e.target.value as typeof st.border } })}>
            {PART_BORDERS.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
        </Field>
      </div>

      <div className="insp-checks">
        <label><input type="checkbox" checked={st.bold} onChange={(e) => patch({ style: { bold: e.target.checked } })} /> Bold</label>
        <label><input type="checkbox" checked={st.invert} onChange={(e) => patch({ style: { invert: e.target.checked } })} /> Invert</label>
        <label><input type="checkbox" checked={part.visible} onChange={(e) => patch({ visible: e.target.checked })} /> Visible</label>
        <label><input type="checkbox" checked={part.locked} onChange={(e) => patch({ locked: e.target.checked })} /> Locked</label>
      </div>

      {part.type === 'field' ? (
        <p className="insp-hint">Fields hold text. Read them in scripts with <code>field "{part.name}"</code>.</p>
      ) : (
        <ScriptEditor
          key={part.id}
          label="Part script"
          hint="Runs on click."
          value={part.script}
          onChange={(v) => patch({ script: v }, 'script')}
        />
      )}
    </div>
  )
}