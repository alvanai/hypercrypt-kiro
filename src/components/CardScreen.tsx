import type { CSSProperties, KeyboardEvent } from 'react'
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Card, type Part } from '../types'
import type { Session } from '../lib/script'
import { DARK_BACKGROUNDS, getBackground } from '../lib/backgrounds'
import { spriteDataUrl } from '../lib/sprites'
import { fieldText, isPartVisible } from '../lib/player'
import '../styles/screen.css'

interface Props {
  card: Card
  session: Session
  onPartClick?: (part: Part) => void
  onFieldChange?: (part: Part, value: string) => void
  /** Blocks interaction with the parts (for example while a dialog is open). */
  locked?: boolean
  scale?: number
  /** Draw hidden parts faded instead of skipping them (editor). */
  showHidden?: boolean
  children?: React.ReactNode
}

const BONE = '#f4f1e8'
const MIDNIGHT = '#0c0b0a'

export default function CardScreen({ card, session, onPartClick, onFieldChange, locked, scale = 1, showHidden, children }: Props) {
  const dark = DARK_BACKGROUNDS.has(card.background)
  const bg = getBackground(card.background).style

  return (
    <div
      className={`screen${dark ? ' dark' : ''}`}
      style={{ ...bg, width: CANVAS_WIDTH, height: CANVAS_HEIGHT, transform: `scale(${scale})` }}
      aria-label={card.name}
    >
      <div className="screen-parts" inert={locked}>
        {card.parts.map((part) =>
          showHidden || isPartVisible(part, session) ? (
            <PartView
              key={part.id}
              part={part}
              dark={dark}
              hidden={!isPartVisible(part, session)}
              session={session}
              onClick={onPartClick}
              onFieldChange={onFieldChange}
            />
          ) : null,
        )}
      </div>
      {children}
    </div>
  )
}

interface PartProps {
  part: Part
  dark: boolean
  hidden: boolean
  session: Session
  onClick?: (part: Part) => void
  onFieldChange?: (part: Part, value: string) => void
}

function PartView({ part, dark, hidden, session, onClick, onFieldChange }: PartProps) {
  const s = part.style
  const pos: CSSProperties = {
    left: part.x,
    top: part.y,
    width: part.w,
    height: part.h,
    fontFamily: s.font === 'pixel' ? 'var(--font-pixel)' : 'var(--font-mono)',
    fontSize: s.size,
    fontWeight: s.bold ? 700 : 400,
    textAlign: s.align,
    justifyContent: s.align === 'left' ? 'flex-start' : s.align === 'right' ? 'flex-end' : 'center',
  }
  const cls = `part part--${part.type} border-${s.border}${s.invert ? ' invert' : ''}${hidden ? ' part--hidden' : ''}`

  if (part.type === 'field') {
    const value = fieldText(part, session)
    const common = {
      value,
      'aria-label': part.name,
      spellCheck: false,
      autoComplete: 'off',
      maxLength: 2000,
      onChange: (e: { target: { value: string } }) => onFieldChange?.(part, e.target.value),
    }
    return (
      <div className={cls} style={pos}>
        {part.h >= 40 ? <textarea {...common} /> : <input type="text" {...common} />}
      </div>
    )
  }

  if (part.type === 'button') {
    return (
      <button type="button" className={cls} style={pos} onClick={() => onClick?.(part)}>
        {part.content}
      </button>
    )
  }

  const clickable = part.script.trim() !== ''
  const body =
    part.type === 'art' ? (
      <img src={spriteDataUrl(part.content, (dark !== s.invert) ? BONE : MIDNIGHT)} alt={part.content} draggable={false} />
    ) : part.type === 'text' ? (
      part.content
    ) : null

  if (!clickable) {
    return (
      <div className={cls} style={pos}>
        {body}
      </div>
    )
  }
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      onClick?.(part)
    }
  }
  return (
    <div
      className={`${cls} part--clickable`}
      style={pos}
      role="button"
      tabIndex={0}
      aria-label={part.name}
      onClick={() => onClick?.(part)}
      onKeyDown={onKeyDown}
    >
      {body}
    </div>
  )
}