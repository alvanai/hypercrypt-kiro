import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { createCard, createPart } from '../model'
import {
  applyEffects,
  createSession,
  parse,
  runScript,
  tokenize,
  type Effect,
  type HandlerName,
  type Services,
} from './index'

const cardA = createCard('Hall', {
  parts: [
    createPart('field', { name: 'note', content: 'hello' }),
    createPart('button', { name: 'door' }),
  ],
})
const cardB = createCard('Cellar')
const cardC = createCard('Attic')
const services: Services = {
  cards: [cardA, cardB, cardC],
  soundExists: (n) => n === 'creak',
}

function exec(src: string, event: HandlerName = 'click', session = createSession(cardA.id)) {
  return runScript(src, event, cardA, session, services)
}
const click = (body: string) => `on click\n${body}\nend click`

describe('tokenize', () => {
  it('produces words, numbers, strings, ops with line numbers', () => {
    const { tokens, errors } = tokenize('put 1.5 into var "a" -- note\nadd 2 <= 3')
    expect(errors).toEqual([])
    expect(tokens.map((t) => t.kind)).toEqual([
      'word', 'number', 'word', 'word', 'string', 'newline',
      'word', 'number', 'op', 'number', 'eof',
    ])
    expect(tokens[6].line).toBe(2)
    expect(tokens.find((t) => t.kind === 'string')!.text).toBe('a')
  })

  it('reports unterminated strings and bad characters', () => {
    expect(tokenize('play "x').errors[0]).toEqual({ message: 'Unterminated string.', line: 1 })
    expect(tokenize('\n@').errors[0].line).toBe(2)
  })

  it('never throws', () => {
    fc.assert(fc.property(fc.string(), (s) => void tokenize(s)))
  })
})

describe('parse', () => {
  it('parses handlers case-insensitively', () => {
    const { program, errors } = parse('ON openCard\n go next\nEnd OPENCARD\non click\nend click')
    expect(errors).toEqual([])
    expect(program.handlers.map((h) => h.name)).toEqual(['opencard', 'click'])
  })

  it('parses if/else', () => {
    const { program, errors } = parse(click('if 1 < 2 then\n answer "a"\nelse\n answer "b"\nend if'))
    expect(errors).toEqual([])
    const s = program.handlers[0].body[0]
    expect(s.type === 'if' && s.thenBody.length === 1 && s.elseBody.length === 1).toBe(true)
  })

  it('reports errors with line numbers', () => {
    expect(parse('on click\n frob\nend click').errors[0]).toMatchObject({ line: 2 })
    expect(parse('on click\n answer "x"').errors[0].message).toMatch(/ended/)
    expect(parse('on hover\nend hover').errors[0]).toMatchObject({ line: 1 })
    expect(parse('answer "x"').errors[0]).toMatchObject({ line: 1 })
    expect(parse('on click\n go to\nend click').errors[0]).toMatchObject({ line: 2 })
  })

  it('recovers to later handlers', () => {
    const r = parse('on click\n frob\nend click\non openCard\n go next\nend openCard')
    expect(r.errors).toHaveLength(1)
    expect(r.program.handlers.map((h) => h.name)).toEqual(['opencard'])
  })

  it('never throws, including deep nesting', () => {
    fc.assert(fc.property(fc.string(), (s) => void parse(s)))
    expect(parse(click('answer ' + '('.repeat(5000))).errors.length).toBeGreaterThan(0)
    expect(parse(click('if true then\n'.repeat(5000))).errors.length).toBeGreaterThan(0)
  })
})

describe('interpret', () => {
  it('navigates', () => {
    expect(exec(click('go to card "cellar"')).effects).toEqual([{ type: 'go', cardId: cardB.id }])
    expect(exec(click('go next')).effects).toEqual([{ type: 'go', cardId: cardB.id }])
    expect(exec(click('go prev')).effects).toEqual([{ type: 'go', cardId: cardA.id }])
    expect(exec(click('go last')).effects).toEqual([{ type: 'go', cardId: cardC.id }])
    expect(exec(click('go first')).effects).toEqual([{ type: 'go', cardId: cardA.id }])
    expect(exec(click('put "Attic" into var "dest"\ngo to card var "dest"')).effects.at(-1)).toEqual({
      type: 'go',
      cardId: cardC.id,
    })
  })

  it('navigates by card id too', () => {
    expect(exec(click(`go to card "${cardC.id}"`)).effects).toEqual([{ type: 'go', cardId: cardC.id }])
  })

  it('stops after go', () => {
    const r = exec(click('go next\nanswer "never"'))
    expect(r.effects.some((e) => e.type === 'answer')).toBe(false)
  })

  it('puts into fields and vars and reads them back', () => {
    const r = exec(click('put "a" & "b" into field "note"\nput field "note" & 1 into var "x"\nanswer var "x"'))
    expect(r.error).toBeNull()
    expect(r.effects.at(-1)).toEqual({ type: 'answer', text: 'ab1' })
    expect(r.effects[0]).toMatchObject({ type: 'setField', name: 'note', value: 'ab' })
  })

  it('reads field default content and session overrides', () => {
    expect(exec(click('answer field "note"')).effects).toEqual([{ type: 'answer', text: 'hello' }])
    const part = cardA.parts[0]
    const s = { ...createSession(cardA.id), fields: { [part.id]: 'changed' } }
    expect(exec(click('answer field "note"'), 'click', s).effects).toEqual([{ type: 'answer', text: 'changed' }])
  })

  it('does arithmetic', () => {
    const r = exec(click('add 2 to var "n"\nadd 3 to var "n"\nsubtract 1 from var "n"\nanswer (var "n" * 10 + 4) / 2 mod 7'))
    expect(r.error).toBeNull()
    expect(r.effects.at(-1)).toEqual({ type: 'answer', text: String(((4 * 10 + 4) / 2) % 7) })
  })

  it('compares and uses boolean logic', () => {
    const t = (e: string) => (exec(click(`answer ${e}`)).effects[0] as Effect & { text: string }).text
    expect(t('"A" is "a"')).toBe('true')
    expect(t('2 is 2.0')).toBe('true')
    expect(t('2 is not 3')).toBe('true')
    expect(t('10 > 9')).toBe('true')
    expect(t('"10" < "9"')).toBe('false')
    expect(t('1 <= 1 and not (2 >= 3)')).toBe('true')
    expect(t('false or true')).toBe('true')
    expect(t('-3 + 5')).toBe('2')
  })

  it('branches', () => {
    const src = click('if var "n" is 1 then\n answer "one"\nelse\n answer "other"\nend if')
    expect(exec(src).effects).toEqual([{ type: 'answer', text: 'other' }])
    const s = applyEffects(createSession(cardA.id), [{ type: 'setVar', name: 'n', value: 1 }])
    expect(exec(src, 'click', s).effects).toEqual([{ type: 'answer', text: 'one' }])
  })

  it('shows, hides, plays', () => {
    const door = cardA.parts[1]
    const r = exec(click('hide part "Door"\nshow part "door"\nplay "creak"'))
    expect(r.effects).toEqual([
      { type: 'hide', partId: door.id, name: 'door' },
      { type: 'show', partId: door.id, name: 'door' },
      { type: 'play', sound: 'creak' },
    ])
  })

  it('supports `the` and `it`', () => {
    expect(exec(click('answer the card & the cardNumber & "/" & the cardCount')).effects).toEqual([
      { type: 'answer', text: 'Hall1/3' },
    ])
    expect(exec(click('put 5 into var "a"\nanswer it')).effects.at(-1)).toEqual({ type: 'answer', text: '5' })
  })

  it('runs only the requested handler', () => {
    const src = 'on openCard\n answer "open"\nend openCard\non click\n answer "click"\nend click'
    expect(exec(src, 'opencard').effects).toEqual([{ type: 'answer', text: 'open' }])
    expect(exec('on click\nend click', 'opencard')).toEqual({ effects: [], error: null })
  })

  it('returns errors with line numbers and keeps earlier effects', () => {
    const cases: [string, number][] = [
      ['answer "ok"\nput 1 into field "nope"', 3],
      ['go to card "missing"', 2],
      ['answer 1 / 0', 2],
      ['add "abc" to var "x"', 2],
      ['play "boom"', 2],
      ['answer the mood', 2],
      ['if 3 then\nanswer "x"\nend if', 2],
      ['hide part "ghost"', 2],
    ]
    for (const [body, line] of cases) {
      const r = exec(click(body))
      expect(r.error, body).not.toBeNull()
      expect(r.error!.line, body).toBe(line)
    }
    expect(exec(click('answer "ok"\nanswer 1 / 0')).effects).toEqual([{ type: 'answer', text: 'ok' }])
  })

  it('surfaces syntax errors without throwing', () => {
    expect(exec('on click\n frob\nend click').error).toMatchObject({ line: 2 })
  })

  it('does not mutate the session', () => {
    const s = createSession(cardA.id)
    exec(click('put 1 into var "a"'), 'click', s)
    expect(s.vars).toEqual({})
  })

  it('never throws on arbitrary scripts', () => {
    fc.assert(fc.property(fc.string(), (s) => void exec(s)))
    const words = ['on click', 'end click', 'go next', 'put', 'into', 'var', 'field', '"a"', '1', 'if', 'then', 'else', 'end if', 'and', '(', ')', '&', '\n', 'it', 'the card']
    fc.assert(
      fc.property(fc.array(fc.constantFrom(...words), { maxLength: 30 }), (ws) => void exec(ws.join(' '))),
    )
  })

  it('property: add then read equals the sum', () => {
    fc.assert(
      fc.property(fc.integer({ min: -1e6, max: 1e6 }), fc.integer({ min: -1e6, max: 1e6 }), (a, b) => {
        const r = exec(click(`add ${a < 0 ? `(${a})` : a} to var "n"\nadd ${b < 0 ? `(${b})` : b} to var "n"\nanswer var "n"`))
        expect(r.error).toBeNull()
        expect(r.effects.at(-1)).toEqual({ type: 'answer', text: String(a + b) })
      }),
    )
  })

  it('property: concatenation matches string join', () => {
    const safe = fc.stringMatching(/^[a-zA-Z0-9 ]{0,10}$/)
    fc.assert(
      fc.property(safe, safe, (a, b) => {
        const r = exec(click(`answer "${a}" & "${b}"`))
        expect(r.effects).toEqual([{ type: 'answer', text: a + b }])
      }),
    )
  })
})