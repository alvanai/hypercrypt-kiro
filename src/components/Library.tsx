import { useRef, useState, type ChangeEvent } from 'react'
import { CANVAS_HEIGHT, CANVAS_WIDTH, type Stack } from '../types'
import CardScreen from './CardScreen'
import { useScale } from '../hooks/useScale'
import { SAMPLES } from '../data/samples'
import { createStack, uid } from '../lib/model'
import { createSession } from '../lib/script'
import { editHref, playHref } from '../lib/share'
import { importStack, loadLibrary, restoreSamples, trySaveStack } from '../lib/storage'
import '../styles/player.css'
import '../styles/library.css'

const MAX_IMPORT_BYTES = 2_000_000

/** The stack's start card, drawn at 512x342 and scaled to fit its container. */
function Preview({ stack }: { stack: Stack }) {
  const ref = useRef<HTMLDivElement>(null)
  const scale = useScale(ref, CANVAS_WIDTH)
  const card = stack.cards.find((c) => c.id === stack.startCardId) ?? stack.cards[0]
  return (
    <div
      className="screen-frame lib-preview"
      ref={ref}
      style={{ height: CANVAS_HEIGHT * scale }}
      role="img"
      aria-label={`Preview of ${stack.title}`}
    >
      <CardScreen card={card} session={createSession(card.id)} scale={scale} locked />
    </div>
  )
}

function StackCard({ stack, featured }: { stack: Stack; featured: boolean }) {
  const n = stack.cards.length
  return (
    <article className={`lib-card${featured ? ' featured' : ''}`}>
      <Preview stack={stack} />
      <div className="lib-body">
        {featured && <p className="lib-badge display">Featured</p>}
        <h2 className="lib-card-title display">{stack.title}</h2>
        <p className="lib-meta">
          {n} card{n === 1 ? '' : 's'}
          {stack.author ? ` · by ${stack.author}` : ''}
        </p>
        {stack.blurb && <p className="lib-blurb">{stack.blurb}</p>}
        <div className="lib-actions">
          <a className="btn" href={playHref(stack.id)}>
            PLAY
          </a>
          <a className="btn" href={editHref(stack.id)}>
            EDIT
          </a>
        </div>
      </div>
    </article>
  )
}

export default function Library() {
  const [stacks, setStacks] = useState<Stack[]>(() => loadLibrary(SAMPLES))
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const say = (text: string, bad = false) => setMessage({ text, bad })

  const onNew = () => {
    const stack = createStack('Untitled Stack')
    if (!trySaveStack(stack)) {
      say('Could not save. The browser blocked storage.', true)
      return
    }
    window.location.hash = editHref(stack.id)
  }

  const onImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > MAX_IMPORT_BYTES) {
      say('That file is too large to be a stack.', true)
      return
    }
    const { stack, error } = importStack(await file.text())
    if (!stack) {
      say(`Import failed: ${error}`, true)
      return
    }
    // Never overwrite an existing stack that happens to share the id.
    const incoming = stacks.some((s) => s.id === stack.id) ? { ...stack, id: uid('stack') } : stack
    if (!trySaveStack(incoming)) {
      say('Could not save. The browser blocked storage.', true)
      return
    }
    setStacks(loadLibrary())
    say(`Imported "${incoming.title}".`)
  }

  const onRestore = () => {
    if (!window.confirm('Restore the sample stacks? Edits you made to the samples will be replaced.')) return
    setStacks(restoreSamples(SAMPLES))
    say('Samples restored.')
  }

  const [featured, ...rest] = stacks

  return (
    <main className="library">
      <header className="lib-head">
        <h1 className="lib-title display">HyperCrypt</h1>
        <p className="lib-tagline display">DEAD TECH. LIVING STORIES.</p>
        <p className="lib-sub">HyperCard, raised from the dead. Build haunted stacks. Share them as a link.</p>
        <div className="lib-toolbar">
          <button type="button" className="btn" onClick={onNew}>
            NEW
          </button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
            IMPORT
          </button>
          <button type="button" className="btn" onClick={onRestore}>
            RESTORE SAMPLES
          </button>
          <input
            ref={fileRef}
            type="file"
            accept=".json,application/json"
            className="lib-file"
            aria-label="Import a stack JSON file"
            onChange={onImportFile}
          />
        </div>
        <p className={`lib-message${message?.bad ? ' bad' : ''}`} role="status" aria-live="polite">
          {message?.text}
        </p>
      </header>

      {stacks.length === 0 ? (
        <section className="lib-empty">
          <p className="display">The crypt is empty.</p>
          <p>Press NEW to start a stack, or RESTORE SAMPLES to bring the two examples back.</p>
        </section>
      ) : (
        <section className="lib-grid" aria-label="Stacks">
          <StackCard stack={featured} featured />
          {rest.map((s) => (
            <StackCard key={s.id} stack={s} featured={false} />
          ))}
        </section>
      )}
    </main>
  )
}