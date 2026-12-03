import type { Stack } from '../types'
import { normalizeStack, type NormalizeResult } from './validate'

export const STORAGE_KEY = 'hypercrypt:library:v1'

type KV = Pick<Storage, 'getItem' | 'setItem'>

function defaultStore(): KV | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

/**
 * Load the library. If nothing has been saved yet, `seed` is saved and returned.
 * Corrupt entries are dropped, never thrown.
 */
export function loadLibrary(seed: Stack[] = [], store: KV | null = defaultStore()): Stack[] {
  const raw = store?.getItem(STORAGE_KEY) ?? null
  if (raw === null) {
    if (seed.length > 0) saveLibrary(seed, store)
    return seed.slice()
  }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const stacks: Stack[] = []
    const ids = new Set<string>()
    for (const item of parsed) {
      const { stack } = normalizeStack(item)
      if (stack && !ids.has(stack.id)) {
        ids.add(stack.id)
        stacks.push(stack)
      }
    }
    return stacks
  } catch {
    return []
  }
}

/** Returns false if the write failed (quota, private mode). */
export function saveLibrary(stacks: Stack[], store: KV | null = defaultStore()): boolean {
  if (!store) return false
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(stacks))
    return true
  } catch {
    return false
  }
}

/** Insert or replace a stack by id and persist. Returns the new library. */
export function saveStack(stack: Stack, store: KV | null = defaultStore()): Stack[] {
  const lib = loadLibrary([], store)
  const i = lib.findIndex((s) => s.id === stack.id)
  if (i >= 0) lib[i] = stack
  else lib.push(stack)
  saveLibrary(lib, store)
  return lib
}

export function removeStack(id: string, store: KV | null = defaultStore()): Stack[] {
  const lib = loadLibrary([], store).filter((s) => s.id !== id)
  saveLibrary(lib, store)
  return lib
}

export function stackFileName(stack: Stack): string {
  const slug = stack.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  return `${slug || 'stack'}.hypercrypt.json`
}

/** Trigger a browser download of the stack as JSON. */
export function downloadStack(stack: Stack): void {
  const blob = new Blob([JSON.stringify(stack, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = stackFileName(stack)
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/** Parse and validate imported JSON text. Does not save; the caller decides. */
export function importStack(text: string): NormalizeResult {
  try {
    return normalizeStack(JSON.parse(text))
  } catch {
    return { stack: null, error: 'File is not valid JSON.' }
  }
}

/** Re-add any missing sample stacks, overwriting edited copies with the originals. */
export function restoreSamples(samples: Stack[], store: KV | null = defaultStore()): Stack[] {
  const lib = loadLibrary([], store)
  for (const sample of samples) {
    const i = lib.findIndex((s) => s.id === sample.id)
    if (i >= 0) lib[i] = sample
    else lib.push(sample)
  }
  saveLibrary(lib, store)
  return lib
}
/** Save one stack. Returns false if the browser refused the write. */
export function trySaveStack(stack: Stack, store: KV | null = defaultStore()): boolean {
  const lib = loadLibrary([], store)
  const i = lib.findIndex((s) => s.id === stack.id)
  if (i >= 0) lib[i] = stack
  else lib.push(stack)
  return saveLibrary(lib, store)
}
