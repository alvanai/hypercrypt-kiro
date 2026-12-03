import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { checkStack } from './health'
import { createCard, createPart, createStack } from './model'
import { normalizeStack } from './validate'
import type { Stack } from '../types'

const NOW = 1_700_000_000_000

function good(): Stack {
  const s = createStack('Good', { blurb: 'A blurb.' })
  s.cards[0].name = 'One'
  s.cards.push(createCard('Two'))
  s.cards[0].parts.push(createPart('button', { name: 'go', script: 'on click\n  go to card "two"\nend click' }))
  s.cards[1].parts.push(createPart('text', { name: 't' }))
  return s
}
const codes = (s: Stack) => checkStack(s, NOW).issues.map((i) => i.code)

describe('checkStack', () => {
  it('reports a clean stack with counts and timestamp', () => {
    const r = checkStack(good(), NOW)
    expect(r).toEqual({ issues: [], errors: 0, warnings: 0, checkedAt: NOW })
  })

  it('flags structural errors', () => {
    expect(codes({ ...good(), cards: [] })).toContain('no-cards')
    expect(codes({ ...good(), startCardId: 'nope' })).toContain('bad-start-card')

    const s = good()
    s.cards[0].background = 'nope'
    s.cards[0].parts.push(createPart('text', { name: 'T' }), createPart('text', { name: 't' }))
    s.cards[0].parts.push(createPart('text', { name: 'far', x: 500 }))
    s.cards[0].parts.push(createPart('art', { name: 'pic', content: 'unicorn' }))
    s.cards[0].parts.push(createPart('text', { name: '  ' }))
    const c = codes(s)
    for (const code of ['bad-background', 'duplicate-part-name', 'out-of-bounds', 'bad-sprite', 'empty-part-name']) {
      expect(c, code).toContain(code)
    }
    const dupId = good()
    dupId.cards[1].id = dupId.cards[0].id
    expect(codes(dupId)).toContain('duplicate-card-id')
  })

  it('reports script errors with line numbers and location', () => {
    const s = good()
    s.cards[0].parts[0].script = 'on click\n  frob\nend click'
    s.cards[1].script = 'on openCard\n  answer "x"'
    const issues = checkStack(s, NOW).issues.filter((i) => i.code === 'script-error')
    expect(issues).toHaveLength(2)
    expect(issues[0]).toMatchObject({ severity: 'error', line: 2, cardId: s.cards[0].id, partId: s.cards[0].parts[0].id })
    expect(issues[1]).toMatchObject({ cardId: s.cards[1].id })
    expect(issues[1].partId).toBeUndefined()
    expect(issues[0].message).toMatch(/line 2/)
  })

  it('resolves go targets by name (any case) or id, including inside if', () => {
    const s = good()
    const id = s.cards[1].id
    s.cards[0].script = [
      'on openCard',
      '  if true then',
      '    go to card "TWO"',
      `    go to card "${id}"`,
      '  else',
      '    go to card "Missing"',
      '  end if',
      '  go to card var "dynamic"',
      'end openCard',
    ].join('\n')
    const bad = checkStack(s, NOW).issues.filter((i) => i.code === 'bad-go-target')
    expect(bad).toHaveLength(1)
    expect(bad[0]).toMatchObject({ line: 6, cardId: s.cards[0].id })
    expect(bad[0].message).toContain('Missing')
  })

  it('emits the four warnings', () => {
    const s = good()
    s.blurb = '  '
    s.cards.push(createCard('two'))
    s.cards[0].parts.push(createPart('button', { name: 'quiet' }))
    s.cards[0].parts.push(createPart('button', { name: 'hidden', visible: false }))
    const r = checkStack(s, NOW)
    expect(r.errors).toBe(0)
    const c = r.issues.map((i) => i.code)
    expect(c).toContain('empty-blurb')
    expect(c.filter((x) => x === 'duplicate-card-name')).toHaveLength(2)
    expect(c.filter((x) => x === 'empty-card')).toHaveLength(1)
    expect(c.filter((x) => x === 'silent-button')).toHaveLength(1)
    expect(r.warnings).toBe(r.issues.length)
  })

  it('counts add up and never throws on arbitrary normalized stacks', () => {
    fc.assert(
      fc.property(fc.jsonValue(), (v) => {
        const { stack } = normalizeStack(v)
        if (!stack) return
        const r = checkStack(stack, NOW)
        expect(r.errors + r.warnings).toBe(r.issues.length)
      }),
    )
    fc.assert(
      fc.property(fc.string(), fc.string(), (a, b) => {
        const s = good()
        s.cards[0].script = a
        s.cards[1].parts[0].script = b
        const r = checkStack(s, NOW)
        expect(r.errors + r.warnings).toBe(r.issues.length)
      }),
    )
  })
})