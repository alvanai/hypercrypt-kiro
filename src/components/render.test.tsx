import { describe, expect, it } from 'vitest'
import { renderToString } from 'react-dom/server'
import Editor from './Editor'
import Player from './Player'
import { HOLLOW_HOUSE, LOCKED_DOOR } from '../data/samples'

describe('component render smoke', () => {
  for (const stack of [HOLLOW_HOUSE, LOCKED_DOOR]) {
    it(`renders the editor for ${stack.title}`, () => {
      const html = renderToString(<Editor stack={stack} />)
      expect(html).toContain(stack.title)
      expect(html).toContain('Playtest')
      expect(html).toContain('Card script')
    })
    it(`renders the player for ${stack.title}`, () => {
      const html = renderToString(<Player stack={stack} />)
      expect(html).toContain(stack.cards[0].name)
      expect(html).toContain('Reset')
    })
  }
})