export type Route =
  | { name: 'library' }
  | { name: 'play'; id: string }
  | { name: 'edit'; id: string }
  | { name: 'shared'; data: string }

/** Parse a location hash such as "#/play/abc" into a Route. Unknown hashes fall back to the library. */
export function parseRoute(hash: string): Route {
  const path = hash.replace(/^#/, '')
  const m = /^\/(play|edit|s)\/(.+)$/.exec(path)
  if (m) {
    const arg = m[2]
    if (m[1] === 'play') return { name: 'play', id: decodeURIComponent(arg) }
    if (m[1] === 'edit') return { name: 'edit', id: decodeURIComponent(arg) }
    return { name: 'shared', data: arg }
  }
  return { name: 'library' }
}