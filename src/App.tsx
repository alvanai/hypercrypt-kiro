import { useEffect, useMemo, useState } from 'react'
import { parseRoute, type Route } from './route'
import Player from './components/Player'
import Editor from './components/Editor'
import { SAMPLES } from './data/samples'
import { loadLibrary } from './lib/storage'
import { decodeStack } from './lib/share'
import { editHref, playHref } from './lib/share'
import type { Stack } from './types'

function currentRoute(): Route {
  return parseRoute(window.location.hash)
}

export default function App() {
  const [route, setRoute] = useState<Route>(currentRoute)

  useEffect(() => {
    const onHashChange = () => setRoute(currentRoute())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  const library = useMemo<Stack[]>(() => loadLibrary(SAMPLES), [route])

  switch (route.name) {
    case 'play': {
      const stack = library.find((s) => s.id === route.id)
      return stack ? <Player key={stack.id} stack={stack} /> : <Missing message={`No stack with id "${route.id}".`} />
    }
    case 'shared': {
      const { stack, error } = decodeStack(route.data)
      return stack ? <Player key={route.data} stack={stack} /> : <Missing message={error ?? 'Bad share link.'} />
    }
    case 'edit': {
      const stack = library.find((s) => s.id === route.id)
      return stack ? <Editor key={stack.id} stack={stack} /> : <Missing message={`No stack with id "${route.id}".`} />
    }
    default:
      return (
        <Placeholder title="Library" detail="Your stacks will appear here.">
          <ul>
            {library.map((s) => (
              <li key={s.id}>
                <a href={playHref(s.id)}>{s.title}</a> · <a href={editHref(s.id)}>edit</a>
              </li>
            ))}
          </ul>
        </Placeholder>
      )
  }
}

function Missing({ message }: { message: string }) {
  return (
    <Placeholder title="Not found" detail={message}>
      <a href="#/">Back to library</a>
    </Placeholder>
  )
}

function Placeholder({ title, detail, children }: { title: string; detail: string; children?: React.ReactNode }) {
  return (
    <main className="placeholder">
      <h1 className="display">HyperCrypt</h1>
      <h2 className="display">{title}</h2>
      <p>{detail}</p>
      {children}
      {title !== 'Library' && !children && <a href="#/">Back to library</a>}
    </main>
  )
}