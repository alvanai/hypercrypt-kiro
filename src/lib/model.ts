import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type Card,
  type Part,
  type PartType,
  type Stack,
} from '../types'

let counter = 0

/** Short unique id. Not cryptographic. */
export function uid(prefix = 'id'): string {
  counter = (counter + 1) % 0xffffff
  const rand = Math.floor(Math.random() * 0xffffff).toString(36)
  return `${prefix}-${Date.now().toString(36)}${counter.toString(36)}${rand}`
}

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n))
}

export const MIN_PART_SIZE = 8

export const PART_DEFAULTS: Record<PartType, Pick<Part, 'w' | 'h' | 'content' | 'style'>> = {
  button: { w: 120, h: 32, content: 'Button', style: 'outline' },
  field: { w: 200, h: 80, content: '', style: 'outline' },
  text: { w: 200, h: 24, content: 'Text', style: 'plain' },
  rect: { w: 100, h: 60, content: '', style: 'outline' },
  art: { w: 64, h: 64, content: 'skull', style: 'plain' },
}

export function createPart(type: PartType, overrides: Partial<Part> = {}): Part {
  const d = PART_DEFAULTS[type]
  const part: Part = {
    id: uid('part'),
    name: `${type}1`,
    type,
    x: Math.round((CANVAS_WIDTH - d.w) / 2),
    y: Math.round((CANVAS_HEIGHT - d.h) / 2),
    w: d.w,
    h: d.h,
    content: d.content,
    script: '',
    visible: true,
    style: d.style,
    ...overrides,
  }
  return part
}

export function createCard(name = 'Card', overrides: Partial<Card> = {}): Card {
  return { id: uid('card'), name, background: 'plain', script: '', parts: [], ...overrides }
}

export function createStack(title = 'Untitled Stack', overrides: Partial<Stack> = {}): Stack {
  const first = createCard('Card 1')
  return {
    id: uid('stack'),
    title,
    blurb: '',
    author: '',
    startCardId: first.id,
    cards: [first],
    ...overrides,
  }
}

/** Deep copy with the same ids. Use for editing without touching the stored stack. */
export function cloneStack(stack: Stack): Stack {
  return JSON.parse(JSON.stringify(stack)) as Stack
}

/** Name for a new part that is unique within the card, e.g. "button2". */
export function nextPartName(card: Card, type: PartType): string {
  const taken = new Set(card.parts.map((p) => p.name.toLowerCase()))
  let i = 1
  while (taken.has(`${type}${i}`)) i++
  return `${type}${i}`
}