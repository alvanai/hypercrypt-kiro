import type { CSSProperties } from 'react'

const BONE = '#f4f1e8'
const MID = '#0c0b0a'

export interface Background {
  id: string
  label: string
  style: CSSProperties
}

function pattern(id: string, label: string, image: string | undefined, size: string, bg = BONE): Background {
  return {
    id,
    label,
    style: {
      backgroundColor: bg,
      backgroundImage: image,
      backgroundSize: size,
      imageRendering: 'pixelated',
    },
  }
}

const dots = (c: string) => `radial-gradient(${c} 1px, transparent 1.5px)`

export const BACKGROUNDS: Record<string, Background> = Object.fromEntries(
  [
    pattern('plain', 'Bone', undefined, 'auto'),
    pattern('night', 'Midnight', undefined, 'auto', MID),
    pattern('dots', 'Dots', dots(MID), '4px 4px'),
    pattern('dots-dark', 'Dark dots', dots(BONE), '4px 4px', MID),
    pattern(
      'checker',
      'Checker',
      `conic-gradient(${MID} 25%, transparent 0 50%, ${MID} 0 75%, transparent 0)`,
      '8px 8px',
    ),
    pattern(
      'stripes',
      'Stripes',
      `repeating-linear-gradient(0deg, ${MID} 0 1px, transparent 1px 4px)`,
      'auto',
    ),
    pattern(
      'diagonal',
      'Diagonal',
      `repeating-linear-gradient(45deg, ${MID} 0 1px, transparent 1px 6px)`,
      'auto',
    ),
    pattern(
      'grid',
      'Grid',
      `linear-gradient(${MID} 1px, transparent 1px), linear-gradient(90deg, ${MID} 1px, transparent 1px)`,
      '16px 16px',
    ),
    pattern(
      'bricks',
      'Bricks',
      `linear-gradient(${MID} 2px, transparent 2px), linear-gradient(90deg, ${MID} 2px, transparent 2px)`,
      '24px 12px',
    ),
  ].map((b) => [b.id, b]),
)

export const BACKGROUND_IDS = Object.keys(BACKGROUNDS)
export const DEFAULT_BACKGROUND = 'plain'

export function getBackground(id: string): Background {
  return BACKGROUNDS[id] ?? BACKGROUNDS[DEFAULT_BACKGROUND]
}
export const DARK_BACKGROUNDS: ReadonlySet<string> = new Set(['night', 'dots-dark'])
