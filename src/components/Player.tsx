import { useCallback, useEffect, useRef, useState } from 'react'
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Part, type Stack } from '../types'
import CardScreen from './CardScreen'
import { useScale } from '../hooks/useScale'
import {
  clickPart,
  currentCard,
  dismissAnswer,
  goBack,
  navigate,
  setFieldText,
  startPlay,
  type Direction,
  type PlayState,
} from '../lib/player'
import { shareUrl } from '../lib/share'
import { isMuted, playSound, setMuted } from '../lib/sound'
import '../styles/player.css'

interface Props {
  stack: Stack
  /** When set (playtest from the editor), shows an exit button instead of the library link. */
  onExit?: () => void
}

export default function Player({ stack, onExit }: Props) {
  const [state, setState] = useState<PlayState>(() => startPlay(stack))
  const [muted, setMutedState] = useState(isMuted())
  const [notice, setNotice] = useState('')
  const frameRef = useRef<HTMLDivElement>(null)
  const okRef = useRef<HTMLButtonElement>(null)
  const scale = useScale(frameRef, CANVAS_WIDTH)

  const card = currentCard(stack, state)
  const cardIndex = stack.cards.findIndex((c) => c.id === card.id)
  const answer = state.answers[0]

  useEffect(() => {
    for (const s of state.sounds) playSound(s)
  }, [state.sounds])

  useEffect(() => {
    if (answer !== undefined) okRef.current?.focus()
  }, [answer])

  const onPartClick = useCallback(
    (part: Part) => setState((s) => clickPart(stack, s, part.id)),
    [stack],
  )
  const onFieldChange = useCallback(
    (part: Part, value: string) => setState((s) => setFieldText(s, part.id, value)),
    [],
  )
  const go = (dir: Direction) => setState((s) => navigate(stack, s, dir))

  const toggleSound = () => {
    setMuted(!muted)
    setMutedState(!muted)
  }

  const share = async () => {
    const url = shareUrl(stack)
    try {
      await navigator.clipboard.writeText(url)
      setNotice('Link copied.')
    } catch {
      window.prompt('Copy this link', url)
      setNotice('')
    }
    window.setTimeout(() => setNotice(''), 2500)
  }

  const atFirst = cardIndex <= 0
  const atLast = cardIndex >= stack.cards.length - 1

  return (
    <main className="player">
      <header className="player-head">
        {onExit ? (
          <button type="button" className="btn" onClick={onExit}>
            ← Back to editor
          </button>
        ) : (
          <a className="btn" href="#/">
            ← Library
          </a>
        )}
        <h1 className="display player-title">{stack.title}</h1>
      </header>

      <div className="screen-frame" ref={frameRef} style={{ height: CANVAS_HEIGHT * scale }}>
        <CardScreen
          card={card}
          session={state.session}
          onPartClick={onPartClick}
          onFieldChange={onFieldChange}
          locked={answer !== undefined}
          scale={scale}
        >
          {answer !== undefined && (
            <div
              className="dialog-overlay"
              onKeyDown={(e) => {
                if (e.key === 'Escape') setState((s) => dismissAnswer(s))
              }}
            >
              <div className="dialog" role="alertdialog" aria-modal="true" aria-label="Message">
                <p>{answer}</p>
                <button ref={okRef} type="button" className="dialog-ok" onClick={() => setState((s) => dismissAnswer(s))}>
                  OK
                </button>
              </div>
            </div>
          )}
        </CardScreen>
      </div>

      {state.error && (
        <p className="player-error" role="alert">
          Script error in {state.error.where}, line {state.error.line}: {state.error.message}
        </p>
      )}

      <nav className="player-bar" aria-label="Player controls">
        <button type="button" className="btn" onClick={() => setState((s) => goBack(stack, s))} disabled={state.history.length === 0}>
          Back
        </button>
        <button type="button" className="btn" onClick={() => go('first')} disabled={atFirst} aria-label="First card">
          |&lt;
        </button>
        <button type="button" className="btn" onClick={() => go('prev')} disabled={atFirst} aria-label="Previous card">
          &lt;
        </button>
        <span className="player-pos">
          {card.name} ({cardIndex + 1}/{stack.cards.length})
        </span>
        <button type="button" className="btn" onClick={() => go('next')} disabled={atLast} aria-label="Next card">
          &gt;
        </button>
        <button type="button" className="btn" onClick={() => go('last')} disabled={atLast} aria-label="Last card">
          &gt;|
        </button>
        <button type="button" className="btn" onClick={() => setState(startPlay(stack))}>
          Reset
        </button>
        <button type="button" className="btn" onClick={toggleSound} aria-pressed={!muted}>
          Sound {muted ? 'off' : 'on'}
        </button>
        <button type="button" className="btn" onClick={share}>
          Share
        </button>
        <span className="player-notice" aria-live="polite">
          {notice}
        </span>
      </nav>
    </main>
  )
}