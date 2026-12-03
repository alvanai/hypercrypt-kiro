import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { createPart, createStack } from './model'
import { normalizeStack } from './validate'
import {
  HISTORY_LIMIT, addCard, addPart, commit, createHistory, deleteCard, deletePart, duplicateCard,
  duplicatePart, endLive, moveCard, redo, setLive, setStartCard, undo, updatePart, updateStack,
} from './edit'
import { CANVAS_HEIGHT, CANVAS_WIDTH } from '../types'

const base = () => createStack('T')

describe('history', () => {
  it('undoes and redoes', () => {
    const a = base()
    const b = updateStack(a, { title: 'B' })
    let h = commit(createHistory(a), b)
    h = undo(h)
    expect(h.present).toBe(a)
    h = redo(h)
    expect(h.present).toBe(b)
    expect(undo(undo(h)).present).toBe(a)
  })

  it('clears redo on a new commit', () => {
    const a = base()
    let h = commit(createHistory(a), updateStack(a, { title: 'B' }))
    h = undo(h)
    h = commit(h, updateStack(a, { title: 'C' }))
    expect(h.future).toEqual([])
  })

  it('is bounded', () => {
    let h = createHistory(base())
    for (let i = 0; i < HISTORY_LIMIT + 50; i++) h = commit(h, updateStack(h.present, { title: `t${i}` }))
    expect(h.past).toHaveLength(HISTORY_LIMIT)
  })

  it('coalesces keyed commits within a second only', () => {
    let h = commit(createHistory(base()), updateStack(base(), { title: 'x' }), 'title', 0)
    h = commit(h, updateStack(h.present, { title: 'xy' }), 'title', 500)
    expect(h.past).toHaveLength(1)
    h = commit(h, updateStack(h.present, { title: 'xyz' }), 'title', 2000)
    expect(h.past).toHaveLength(2)
  })

  it('live changes make one undo step', () => {
    const a = base()
    let h = createHistory(a)
    h = setLive(h, updateStack(h.present, { title: '1' }))
    h = setLive(h, updateStack(h.present, { title: '2' }))
    h = endLive(h, a)
    expect(h.past).toEqual([a])
    expect(undo(h).present).toBe(a)
  })
})

describe('card operations', () => {
  it('adds, duplicates with fresh ids, reorders, deletes', () => {
    let s = base()
    s = { ...s, cards: [{ ...s.cards[0], parts: [createPart('button')] }] }
    const { stack: s2, cardId } = addCard(s)
    expect(s2.cards).toHaveLength(2)
    expect(s.cards).toHaveLength(1)
    const d = duplicateCard(s2, s.cards[0].id)
    expect(d.stack.cards).toHaveLength(3)
    const dup = d.stack.cards[1]
    expect(dup.id).not.toBe(s.cards[0].id)
    expect(dup.parts[0].id).not.toBe(s.cards[0].parts[0].id)
    expect(new Set(d.stack.cards.map((c) => c.name)).size).toBe(3)
    const moved = moveCard(d.stack, cardId, -1)
    expect(moved.cards.map((c) => c.id)).not.toEqual(d.stack.cards.map((c) => c.id))
    expect(moveCard(d.stack, d.stack.cards[0].id, -1)).toBe(d.stack)
    expect(normalizeStack(d.stack).error).toBeNull()
  })

  it('keeps a valid start card and at least one card', () => {
    let s = addCard(base()).stack
    s = setStartCard(s, s.cards[1].id)
    const del = deleteCard(s, s.cards[1].id)
    expect(del.stack.startCardId).toBe(del.stack.cards[0].id)
    expect(deleteCard(del.stack, del.stack.cards[0].id).stack).toBe(del.stack)
  })
})

describe('part operations', () => {
  it('adds uniquely named parts, duplicates, deletes', () => {
    const s = base()
    const cid = s.cards[0].id
    const a = addPart(s, cid, 'button')
    const b = addPart(a.stack, cid, 'button')
    const names = b.stack.cards[0].parts.map((p) => p.name)
    expect(new Set(names).size).toBe(2)
    const d = duplicatePart(b.stack, cid, a.partId)
    expect(d.stack.cards[0].parts).toHaveLength(3)
    expect(new Set(d.stack.cards[0].parts.map((p) => p.name.toLowerCase())).size).toBe(3)
    expect(deletePart(d.stack, cid, d.partId).cards[0].parts).toHaveLength(2)
    expect(s.cards[0].parts).toHaveLength(0)
  })

  it('rejects duplicate names and merges styles', () => {
    const s = base()
    const cid = s.cards[0].id
    const a = addPart(addPart(s, cid, 'button').stack, cid, 'field')
    const [p1, p2] = a.stack.cards[0].parts
    const renamed = updatePart(a.stack, cid, p2.id, { name: p1.name.toUpperCase() })
    expect(renamed.cards[0].parts[1].name).toBe(p2.name)
    const styled = updatePart(a.stack, cid, p1.id, { style: { bold: true, size: 999 } })
    expect(styled.cards[0].parts[0].style).toMatchObject({ bold: true, size: 48, font: 'pixel' })
  })

  it('always keeps geometry on the canvas', () => {
    fc.assert(
      fc.property(fc.integer(), fc.integer(), fc.integer(), fc.integer(), (x, y, w, h) => {
        const s = base()
        const cid = s.cards[0].id
        const a = addPart(s, cid, 'rect')
        const p = updatePart(a.stack, cid, a.partId, { x, y, w, h }).cards[0].parts[0]
        expect(p.x >= 0 && p.y >= 0 && p.x + p.w <= CANVAS_WIDTH && p.y + p.h <= CANVAS_HEIGHT).toBe(true)
        expect(p.w).toBeGreaterThanOrEqual(8)
      }),
    )
  })

  it('migrates legacy string styles', () => {
    const s = base()
    const raw = JSON.parse(JSON.stringify(s))
    raw.cards[0].parts = [{ name: 'a', type: 'button', style: 'inverse' }, { name: 'b', type: 'text', style: 'shadow' }]
    const parts = normalizeStack(raw).stack!.cards[0].parts
    expect(parts[0].style).toMatchObject({ invert: true, border: 'line' })
    expect(parts[1].style).toMatchObject({ invert: false, border: 'shadow' })
  })
})