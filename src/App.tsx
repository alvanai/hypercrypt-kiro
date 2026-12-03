import { useEffect, useState } from 'react'
import { parseRoute, type Route } from './route'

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

  switch (route.name) {
    case 'play':
      return <Placeholder title="Player" detail={`stack: ${route.id}`} />
    case 'edit':
      return <Placeholder title="Editor" detail={`stack: ${route.id}`} />
    case 'shared':
      return <Placeholder title="Shared stack" detail="compressed stack in URL" />
    default:
      return <Placeholder title="Library" detail="Your stacks will appear here." />
  }
}

function Placeholder({ title, detail }: { title: string; detail: string }) {
  return (
    <main className="placeholder">
      <h1 className="display">HyperCrypt</h1>
      <h2 className="display">{title}</h2>
      <p>{detail}</p>
      {title !== 'Library' && <a href="#/">Back to library</a>}
    </main>
  )
}