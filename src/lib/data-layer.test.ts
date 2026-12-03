import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { createCard, createPart, createStack, cloneStack } from './model'
import { normalizeStack } from './validate'
import { decodeStack, encodeStack } from './share'
import { importStack, loadLibrary, removeStack, restoreSamples, saveStack } from './storage'
import { BACKGROUND_IDS } from './backgrounds'
import { SPRITES, SPRITE_SIZE } from './sprites'
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../types'

function memStore() {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
}

function sample() {
  const s = createStack('Crypt')
  s.cards[0].parts.push(createPart('button', { name: 'go', script: 'on click\n go next\nend click' }))
  s.cards.push(createCard('Two'))
  return s
}

describe('model', () => {
  it('cloneStack is deep', () => {
    const s = sample()
    const c = cloneStack(s)
    c.cards[0].parts[0].name = 'changed'
    expect(s.cards[0].parts[0].name).toBe('go')
    expect(c.id).toBe(s.id)
  })
})

describe('normalizeStack', () => {
  it('accepts a valid stack unchanged', () => {
    const s = sample()
    expect(normalizeStack(s)).toEqual({ stack: s, error: null })
  })

  it('rejects non-stacks', () => {
    for (const bad of [null, 1, 'x', [], {}, { cards: [] }, { cards: [1] }]) {
      const r = normalizeStack(bad)
      expect(r.stack).toBeNull()
      expect(r.error).toBeTruthy()
    }
  })

  it('fixes start card, duplicate names, geometry, background', () => {
    const s = sample()
    s.startCardId = 'missing'
    s.cards[0].background = 'nope'
    s.cards[0].parts.push(createPart('button', { name: 'GO', x: -50, y: 9999, w: 99999, h: 1 }))
    const { stack } = normalizeStack(s)
    expect(stack!.startCardId).toBe(stack!.cards[0].id)
    expect(stack!.cards[0].background).toBe('plain')
    const names = stack!.cards[0].parts.map((p) => p.name.toLowerCase())
    expect(new Set(names).size).toBe(names.length)
    const p = stack!.cards[0].parts[1]
    expect(p.x).toBeGreaterThanOrEqual(0)
    expect(p.w).toBe(CANVAS_WIDTH)
    expect(p.y + p.h).toBeLessThanOrEqual(CANVAS_HEIGHT)
  })

  it('never throws and always yields valid geometry for arbitrary input', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (v) => {
        const r = normalizeStack(v)
        expect(r.stack === null).toBe(r.error !== null)
      }),
    )
    fc.assert(
      fc.property(fc.integer(), fc.integer(), fc.integer(), fc.integer(), (x, y, w, h) => {
        const s = sample()
        Object.assign(s.cards[0].parts[0], { x, y, w, h })
        const p = normalizeStack(s).stack!.cards[0].parts[0]
        expect(p.x >= 0 && p.y >= 0 && p.x + p.w <= CANVAS_WIDTH && p.y + p.h <= CANVAS_HEIGHT).toBe(true)
      }),
    )
  })
})

describe('share', () => {
  it('round-trips', () => {
    const s = sample()
    expect(decodeStack(encodeStack(s))).toEqual({ stack: s, error: null })
  })
  it('reports garbage', () => {
    expect(decodeStack('!!!').stack).toBeNull()
  })
})

describe('storage', () => {
  it('seeds, saves, removes, restores', () => {
    const store = memStore()
    const a = sample()
    expect(loadLibrary([a], store)).toHaveLength(1)
    const b = createStack('B')
    expect(saveStack(b, store)).toHaveLength(2)
    expect(removeStack(a.id, store).map((s) => s.id)).toEqual([b.id])
    expect(restoreSamples([a], store)).toHaveLength(2)
  })
  it('survives corrupt storage', () => {
    const store = memStore()
    store.setItem('hypercrypt:library:v1', '{nope')
    expect(loadLibrary([], store)).toEqual([])
  })
  it('importStack validates', () => {
    expect(importStack('nope').error).toBeTruthy()
    expect(importStack(JSON.stringify(sample())).stack).not.toBeNull()
  })
})

describe('assets', () => {
  it('has nine backgrounds', () => expect(BACKGROUND_IDS).toHaveLength(9))
  it('sprites are 16x16', () => {
    for (const rows of Object.values(SPRITES)) {
      expect(rows).toHaveLength(SPRITE_SIZE)
      for (const r of rows) expect(r).toHaveLength(SPRITE_SIZE)
    }
  })
})