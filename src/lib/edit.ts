import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  type Card,
  type Part,
  type PartStyle,
  type PartType,
  type Stack,
} from '../types'
import { BACKGROUNDS } from './backgrounds'
import { MIN_PART_SIZE, clamp, cloneStack, createCard, createPart, uid } from './model'

// ---------------------------------------------------------------------------
// Undo / redo history
// ---------------------------------------------------------------------------

export const HISTORY_LIMIT = 100
const COALESCE_MS = 1000

export interface History {
  past: Stack[]
  present: Stack
  future: Stack[]
  lastKey: string | null
  lastTime: number
}

export const createHistory = (stack: Stack): History => ({
  past: [],
  present: stack,
  future: [],
  lastKey: null,
  lastTime: 0,
})

function pushPast(past: Stack[], s: Stack): Stack[] {
  const next = [...past, s]
  return next.length > HISTORY_LIMIT ? next.slice(next.length - HISTORY_LIMIT) : next
}

/**
 * Record a change. Commits that share a `key` within one second (typing in one field)
 * collapse into a single undo step.
 */
export function commit(h: History, next: Stack, key: string | null = null, now = Date.now()): History {
  if (next === h.present) return h
  const merge = key !== null && key === h.lastKey && now - h.lastTime < COALESCE_MS && h.past.length > 0
  return {
    past: merge ? h.past : pushPast(h.past, h.present),
    present: next,
    future: [],
    lastKey: key,
    lastTime: now,
  }
}

/** Replace the present without recording history (mid-drag). Pair with `endLive`. */
export function setLive(h: History, next: Stack): History {
  return next === h.present ? h : { ...h, present: next }
}

/** Finish a live change: `before` becomes one undo step if anything changed. */
export function endLive(h: History, before: Stack): History {
  if (before === h.present) return h
  return { past: pushPast(h.past, before), present: h.present, future: [], lastKey: null, lastTime: 0 }
}

export function undo(h: History): History {
  const prev = h.past.at(-1)
  if (!prev) return h
  return { past: h.past.slice(0, -1), present: prev, future: [h.present, ...h.future], lastKey: null, lastTime: 0 }
}

export function redo(h: History): History {
  const [next, ...rest] = h.future
  if (!next) return h
  return { past: pushPast(h.past, h.present), present: next, future: rest, lastKey: null, lastTime: 0 }
}

// ---------------------------------------------------------------------------
// Stack operations. All pure: the input stack is never modified.
// ---------------------------------------------------------------------------

function uniqueName(taken: string[], base: string): string {
  const set = new Set(taken.map((n) => n.toLowerCase()))
  if (!set.has(base.toLowerCase())) return base
  for (let i = 2; ; i++) if (!set.has(`${base} ${i}`.toLowerCase())) return `${base} ${i}`
}

function uniquePartName(card: Card, base: string): string {
  const set = new Set(card.parts.map((p) => p.name.toLowerCase()))
  if (!set.has(base.toLowerCase())) return base
  for (let i = 2; ; i++) if (!set.has(`${base}${i}`.toLowerCase())) return `${base}${i}`
}

export function isPartNameFree(card: Card, name: string, exceptId?: string): boolean {
  const lower = name.trim().toLowerCase()
  return lower !== '' && !card.parts.some((p) => p.id !== exceptId && p.name.toLowerCase() === lower)
}

function withCard(stack: Stack, cardId: string, fn: (card: Card, copy: Stack) => void): Stack {
  const copy = cloneStack(stack)
  const card = copy.cards.find((c) => c.id === cardId)
  if (!card) return stack
  fn(card, copy)
  return copy
}

export function addCard(stack: Stack, afterId?: string): { stack: Stack; cardId: string } {
  const copy = cloneStack(stack)
  const card = createCard(uniqueName(copy.cards.map((c) => c.name), `Card ${copy.cards.length + 1}`))
  const i = afterId ? copy.cards.findIndex((c) => c.id === afterId) : -1
  copy.cards.splice(i >= 0 ? i + 1 : copy.cards.length, 0, card)
  return { stack: copy, cardId: card.id }
}

export function duplicateCard(stack: Stack, id: string): { stack: Stack; cardId: string } {
  const copy = cloneStack(stack)
  const i = copy.cards.findIndex((c) => c.id === id)
  if (i < 0) return { stack, cardId: id }
  const src = copy.cards[i]
  const dup: Card = {
    ...src,
    id: uid('card'),
    name: uniqueName(copy.cards.map((c) => c.name), `${src.name} copy`),
    parts: src.parts.map((p) => ({ ...p, id: uid('part'), style: { ...p.style } })),
  }
  copy.cards.splice(i + 1, 0, dup)
  return { stack: copy, cardId: dup.id }
}

/** Remove a card. The last remaining card cannot be deleted. Returns the card to select next. */
export function deleteCard(stack: Stack, id: string): { stack: Stack; cardId: string } {
  const i = stack.cards.findIndex((c) => c.id === id)
  if (i < 0 || stack.cards.length <= 1) return { stack, cardId: id }
  const copy = cloneStack(stack)
  copy.cards.splice(i, 1)
  if (copy.startCardId === id) copy.startCardId = copy.cards[0].id
  return { stack: copy, cardId: copy.cards[Math.min(i, copy.cards.length - 1)].id }
}

export function moveCard(stack: Stack, id: string, delta: -1 | 1): Stack {
  const i = stack.cards.findIndex((c) => c.id === id)
  const j = i + delta
  if (i < 0 || j < 0 || j >= stack.cards.length) return stack
  const copy = cloneStack(stack)
  ;[copy.cards[i], copy.cards[j]] = [copy.cards[j], copy.cards[i]]
  return copy
}

export function setStartCard(stack: Stack, id: string): Stack {
  if (stack.startCardId === id || !stack.cards.some((c) => c.id === id)) return stack
  return { ...cloneStack(stack), startCardId: id }
}

export function updateCard(
  stack: Stack,
  id: string,
  patch: Partial<Pick<Card, 'name' | 'background' | 'script'>>,
): Stack {
  return withCard(stack, id, (card) => {
    if (patch.name !== undefined) card.name = patch.name.slice(0, 120)
    if (patch.background !== undefined && patch.background in BACKGROUNDS) card.background = patch.background
    if (patch.script !== undefined) card.script = patch.script
  })
}

export function updateStack(stack: Stack, patch: Partial<Pick<Stack, 'title' | 'blurb' | 'author'>>): Stack {
  const copy = cloneStack(stack)
  if (patch.title !== undefined) copy.title = patch.title.slice(0, 120)
  if (patch.blurb !== undefined) copy.blurb = patch.blurb.slice(0, 500)
  if (patch.author !== undefined) copy.author = patch.author.slice(0, 120)
  return copy
}

export function addPart(stack: Stack, cardId: string, type: PartType): { stack: Stack; partId: string } {
  let partId = ''
  const next = withCard(stack, cardId, (card) => {
    const part = createPart(type)
    part.name = uniquePartName(card, type)
    // Stagger new parts so they do not land exactly on top of each other.
    const n = card.parts.length % 8
    part.x = clamp(part.x + n * 8, 0, CANVAS_WIDTH - part.w)
    part.y = clamp(part.y + n * 8, 0, CANVAS_HEIGHT - part.h)
    card.parts.push(part)
    partId = part.id
  })
  return { stack: next, partId }
}

export function duplicatePart(stack: Stack, cardId: string, partId: string): { stack: Stack; partId: string } {
  let newId = partId
  const next = withCard(stack, cardId, (card) => {
    const src = card.parts.find((p) => p.id === partId)
    if (!src) return
    const dup: Part = { ...src, id: uid('part'), name: uniquePartName(card, src.name), style: { ...src.style } }
    dup.x = clamp(src.x + 12, 0, CANVAS_WIDTH - dup.w)
    dup.y = clamp(src.y + 12, 0, CANVAS_HEIGHT - dup.h)
    dup.locked = false
    card.parts.splice(card.parts.indexOf(src) + 1, 0, dup)
    newId = dup.id
  })
  return { stack: next, partId: newId }
}

export function deletePart(stack: Stack, cardId: string, partId: string): Stack {
  return withCard(stack, cardId, (card) => {
    card.parts = card.parts.filter((p) => p.id !== partId)
  })
}

export type PartPatch = Partial<Omit<Part, 'id' | 'type' | 'style'>> & { style?: Partial<PartStyle> }

/** Apply a patch to a part, keeping names unique and geometry on the canvas. */
export function updatePart(stack: Stack, cardId: string, partId: string, patch: PartPatch): Stack {
  return withCard(stack, cardId, (card) => {
    const part = card.parts.find((p) => p.id === partId)
    if (!part) return
    const { style, name, ...rest } = patch
    Object.assign(part, rest)
    if (name !== undefined && isPartNameFree(card, name, partId)) part.name = name.trim().slice(0, 120)
    if (style) {
      part.style = { ...part.style, ...style }
      part.style.size = Math.round(clamp(part.style.size, MIN_FONT_SIZE, MAX_FONT_SIZE))
    }
    part.w = Math.round(clamp(part.w, MIN_PART_SIZE, CANVAS_WIDTH))
    part.h = Math.round(clamp(part.h, MIN_PART_SIZE, CANVAS_HEIGHT))
    part.x = Math.round(clamp(part.x, 0, CANVAS_WIDTH - part.w))
    part.y = Math.round(clamp(part.y, 0, CANVAS_HEIGHT - part.h))
  })
}