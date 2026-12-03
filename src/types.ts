export const CANVAS_WIDTH = 512
export const CANVAS_HEIGHT = 342

export type PartType = 'button' | 'field' | 'text' | 'rect' | 'art'
export type PartFont = 'pixel' | 'mono'
export type PartAlign = 'left' | 'center' | 'right'
export type PartBorder = 'none' | 'line' | 'shadow'

export const PART_TYPES: readonly PartType[] = ['button', 'field', 'text', 'rect', 'art']
export const PART_FONTS: readonly PartFont[] = ['pixel', 'mono']
export const PART_ALIGNS: readonly PartAlign[] = ['left', 'center', 'right']
export const PART_BORDERS: readonly PartBorder[] = ['none', 'line', 'shadow']
export const MIN_FONT_SIZE = 8
export const MAX_FONT_SIZE = 48

export interface PartStyle {
  font: PartFont
  /** Pixels on the 512x342 canvas. */
  size: number
  align: PartAlign
  bold: boolean
  /** Swap ink and paper for this part. */
  invert: boolean
  border: PartBorder
}

export interface Part {
  id: string
  /** Unique within its card. Scripts address parts by name. */
  name: string
  type: PartType
  x: number
  y: number
  w: number
  h: number
  /** Label, field text, or sprite name (for `art`). */
  content: string
  script: string
  visible: boolean
  /** Editor-only: a locked part cannot be dragged or resized. */
  locked: boolean
  style: PartStyle
}

export interface Card {
  id: string
  name: string
  /** A key of BACKGROUNDS. */
  background: string
  script: string
  parts: Part[]
}

export interface Stack {
  id: string
  title: string
  blurb: string
  author: string
  startCardId: string
  cards: Card[]
}