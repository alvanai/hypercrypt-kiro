import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MAX_FONT_SIZE,
  MIN_FONT_SIZE,
  PART_ALIGNS,
  PART_BORDERS,
  PART_FONTS,
  PART_TYPES,
  type Card,
  type Part,
  type PartStyle,
  type PartType,
  type Stack,
} from '../types'
import { BACKGROUNDS, DEFAULT_BACKGROUND } from './backgrounds'
import { MIN_PART_SIZE, PART_DEFAULTS, clamp, uid } from './model'

export interface NormalizeResult {
  stack: Stack | null
  error: string | null
}

const MAX_CARDS = 200
const MAX_PARTS = 200
const MAX_SHORT = 120
const MAX_TEXT = 20000

type Obj = Record<string, unknown>

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

function str(v: unknown, fallback: string, max: number): string {
  return typeof v === 'string' ? v.slice(0, max) : fallback
}

function num(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback
}

function uniqueId(raw: unknown, prefix: string, seen: Set<string>): string {
  let id = typeof raw === 'string' && raw.length > 0 && raw.length <= MAX_SHORT ? raw : uid(prefix)
  while (seen.has(id)) id = uid(prefix)
  seen.add(id)
  return id
}

/** Style values from before PartStyle became an object. */
const LEGACY_STYLES: Record<string, Partial<PartStyle>> = {
  plain: { border: 'none', invert: false },
  outline: { border: 'line', invert: false },
  shadow: { border: 'shadow', invert: false },
  inverse: { border: 'line', invert: true },
}

function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(v as T) ? (v as T) : fallback
}

function normalizeStyle(raw: unknown, base: PartStyle): PartStyle {
  if (typeof raw === 'string') return { ...base, ...LEGACY_STYLES[raw] }
  if (!isObj(raw)) return { ...base }
  return {
    font: oneOf(raw.font, PART_FONTS, base.font),
    size: Math.round(clamp(num(raw.size, base.size), MIN_FONT_SIZE, MAX_FONT_SIZE)),
    align: oneOf(raw.align, PART_ALIGNS, base.align),
    bold: typeof raw.bold === 'boolean' ? raw.bold : base.bold,
    invert: typeof raw.invert === 'boolean' ? raw.invert : base.invert,
    border: oneOf(raw.border, PART_BORDERS, base.border),
  }
}

function normalizePart(raw: unknown, ids: Set<string>, names: Set<string>): Part | null {
  if (!isObj(raw)) return null
  const type: PartType = PART_TYPES.includes(raw.type as PartType) ? (raw.type as PartType) : 'text'
  const d = PART_DEFAULTS[type]
  const w = Math.round(clamp(num(raw.w, d.w), MIN_PART_SIZE, CANVAS_WIDTH))
  const h = Math.round(clamp(num(raw.h, d.h), MIN_PART_SIZE, CANVAS_HEIGHT))
  const x = Math.round(clamp(num(raw.x, 0), 0, CANVAS_WIDTH - w))
  const y = Math.round(clamp(num(raw.y, 0), 0, CANVAS_HEIGHT - h))

  let base = str(raw.name, '', MAX_SHORT).trim() || type
  let name = base
  for (let i = 2; names.has(name.toLowerCase()); i++) name = `${base}${i}`
  names.add(name.toLowerCase())

  return {
    id: uniqueId(raw.id, 'part', ids),
    name,
    type,
    x,
    y,
    w,
    h,
    content: str(raw.content, d.content, MAX_TEXT),
    script: str(raw.script, '', MAX_TEXT),
    visible: typeof raw.visible === 'boolean' ? raw.visible : true,
    locked: typeof raw.locked === 'boolean' ? raw.locked : false,
    style: normalizeStyle(raw.style, d.style),
  }
}

function normalizeCard(raw: unknown, index: number, cardIds: Set<string>): Card | null {
  if (!isObj(raw)) return null
  const partIds = new Set<string>()
  const names = new Set<string>()
  const parts: Part[] = []
  if (Array.isArray(raw.parts)) {
    for (const p of raw.parts.slice(0, MAX_PARTS)) {
      const part = normalizePart(p, partIds, names)
      if (part) parts.push(part)
    }
  }
  return {
    id: uniqueId(raw.id, 'card', cardIds),
    name: str(raw.name, `Card ${index + 1}`, MAX_SHORT),
    background:
      typeof raw.background === 'string' && raw.background in BACKGROUNDS
        ? raw.background
        : DEFAULT_BACKGROUND,
    script: str(raw.script, '', MAX_TEXT),
    parts,
  }
}

/** Validate untrusted data (import, URL, storage) and repair what can be repaired. */
export function normalizeStack(input: unknown): NormalizeResult {
  if (!isObj(input)) return { stack: null, error: 'Stack must be an object.' }
  if (!Array.isArray(input.cards) || input.cards.length === 0) {
    return { stack: null, error: 'Stack needs at least one card.' }
  }
  const cardIds = new Set<string>()
  const cards: Card[] = []
  input.cards.slice(0, MAX_CARDS).forEach((c, i) => {
    const card = normalizeCard(c, i, cardIds)
    if (card) cards.push(card)
  })
  if (cards.length === 0) return { stack: null, error: 'Stack has no valid cards.' }

  const startCardId =
    typeof input.startCardId === 'string' && cards.some((c) => c.id === input.startCardId)
      ? input.startCardId
      : cards[0].id

  return {
    stack: {
      id: typeof input.id === 'string' && input.id.length > 0 ? input.id.slice(0, MAX_SHORT) : uid('stack'),
      title: str(input.title, 'Untitled Stack', MAX_SHORT),
      blurb: str(input.blurb, '', 500),
      author: str(input.author, '', MAX_SHORT),
      startCardId,
      cards,
    },
    error: null,
  }
}