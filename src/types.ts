export const CANVAS_WIDTH = 512
export const CANVAS_HEIGHT = 342

export type PartType = 'button' | 'field' | 'text' | 'rect' | 'art'
export type PartStyle = 'plain' | 'outline' | 'shadow' | 'inverse'

export const PART_TYPES: readonly PartType[] = ['button', 'field', 'text', 'rect', 'art']
export const PART_STYLES: readonly PartStyle[] = ['plain', 'outline', 'shadow', 'inverse']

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