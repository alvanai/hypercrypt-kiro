import { describe, expect, it } from 'vitest'
import { SAMPLES, HOLLOW_HOUSE, LOCKED_DOOR } from './samples'
import { normalizeStack } from '../lib/validate'
import { parse } from '../lib/script'
import { clickPart, currentCard, dismissAnswer, navigate, setFieldText, startPlay, type PlayState } from '../lib/player'
import { checkStack } from '../lib/health'
import type { Stack } from '../types'

function partId(stack: Stack, state: PlayState, name: string): string {
  const p = currentCard(stack, state).parts.find((x) => x.name === name)
  if (!p) throw new Error(`no part ${name} on ${currentCard(stack, state).name}`)
  return p.id
}
const click = (s: Stack, st: PlayState, name: string) => clickPart(s, st, partId(s, st, name))
const type = (s: Stack, st: PlayState, name: string, text: string) => setFieldText(st, partId(s, st, name), text)
const at = (s: Stack, st: PlayState) => currentCard(s, st).name

describe('samples', () => {
  it('has the two documented stacks', () => {
    expect(HOLLOW_HOUSE.cards).toHaveLength(7)
    expect(LOCKED_DOOR.cards).toHaveLength(2)
  })

  for (const stack of SAMPLES) {
    describe(stack.title, () => {
      it('is already valid', () => {
        expect(normalizeStack(stack)).toEqual({ stack, error: null })
      })

      it('has scripts that parse and `go to card` targets that exist', () => {
        const names = new Set(stack.cards.map((c) => c.name.toLowerCase()))
        const scripts = stack.cards.flatMap((c) => [c.script, ...c.parts.map((p) => p.script)])
        for (const src of scripts) {
          expect(parse(src).errors, src).toEqual([])
          for (const m of src.matchAll(/go to card "([^"]+)"/g)) expect(names.has(m[1].toLowerCase()), m[1]).toBe(true)
        }
      })

      it('has no health errors or warnings', () => {
        const r = checkStack(stack)
        expect(r.issues).toEqual([])
      })

      it('visits no error when every card is entered in order', () => {
        let st = startPlay(stack)
        for (let i = 0; i < stack.cards.length; i++) {
          st = navigate(stack, st, 'next')
          expect(st.error).toBeNull()
        }
      })
    })
  }
})

describe('The Hollow House playthrough', () => {
  const s = HOLLOW_HOUSE

  it('refuses the cellar without the candle', () => {
    let st = startPlay(s)
    st = click(s, st, 'enter')
    expect(at(s, st)).toBe('Hall')
    st = click(s, st, 'cellar')
    expect(at(s, st)).toBe('Hall')
    expect(st.answers[0]).toMatch(/black/)
    expect(st.history.at(-1)).not.toBe('hh-hall')
  })

  it('rejects the wrong word', () => {
    let st = click(s, startPlay(s), 'enter')
    st = type(s, st, 'word', 'nope')
    st = click(s, st, 'speak')
    expect(at(s, st)).toBe('Hall')
    expect(st.answers[0]).toMatch(/Nothing answers/)
  })

  function toAttic() {
    let st = click(s, startPlay(s), 'enter')
    st = click(s, st, 'study')
    st = click(s, st, 'candle')
    expect(st.answers[0]).toMatch(/candle/)
    st = dismissAnswer(st)
    st = click(s, st, 'back')
    st = click(s, st, 'cellar')
    expect(at(s, st)).toBe('Cellar')
    st = click(s, st, 'up')
    st = type(s, st, 'word', 'hollow')
    st = click(s, st, 'speak')
    expect(at(s, st)).toBe('Attic')
    expect(st.error).toBeNull()
    return st
  }

  it('reaches the escape ending', () => {
    const st = click(s, toAttic(), 'window')
    expect(at(s, st)).toBe('Escape')
    expect(at(s, click(s, st, 'again'))).toBe('Porch')
  })

  it('reaches the haunted ending', () => {
    expect(at(s, click(s, toAttic(), 'coffin'))).toBe('Haunted')
  })
})

describe('The Locked Door playthrough', () => {
  const s = LOCKED_DOOR
  it('opens with RAVEN only', () => {
    let st = startPlay(s)
    st = click(s, type(s, st, 'password', 'crow'), 'open')
    expect(at(s, st)).toBe('The Door')
    expect(st.answers).toHaveLength(1)
    st = click(s, type(s, dismissAnswer(st), 'password', 'Raven'), 'open')
    expect(at(s, st)).toBe('Inside')
  })
})