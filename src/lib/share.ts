import LZString from 'lz-string'
import type { Stack } from '../types'
import { normalizeStack, type NormalizeResult } from './validate'

export const playHref = (id: string) => `#/play/${encodeURIComponent(id)}`
export const editHref = (id: string) => `#/edit/${encodeURIComponent(id)}`
export const LIBRARY_HREF = '#/'

export function encodeStack(stack: Stack): string {
  return LZString.compressToEncodedURIComponent(JSON.stringify(stack))
}

/** Decode and validate the payload of `#/s/<data>`. Never throws. */
export function decodeStack(data: string): NormalizeResult {
  try {
    const json = LZString.decompressFromEncodedURIComponent(data)
    if (!json) return { stack: null, error: 'Share link is empty or corrupted.' }
    return normalizeStack(JSON.parse(json))
  } catch {
    return { stack: null, error: 'Share link could not be read.' }
  }
}

export const sharedHref = (stack: Stack) => `#/s/${encodeStack(stack)}`

/** Absolute share URL for the current page, keeping any base path. */
export function shareUrl(stack: Stack, loc: Pick<Location, 'origin' | 'pathname'> = window.location): string {
  return `${loc.origin}${loc.pathname}${sharedHref(stack)}`
}