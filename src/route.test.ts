import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import { parseRoute } from './route'

describe('parseRoute', () => {
  it('routes known hashes', () => {
    expect(parseRoute('#/')).toEqual({ name: 'library' })
    expect(parseRoute('#/play/crypt')).toEqual({ name: 'play', id: 'crypt' })
    expect(parseRoute('#/edit/crypt')).toEqual({ name: 'edit', id: 'crypt' })
    expect(parseRoute('#/s/N4Ig')).toEqual({ name: 'shared', data: 'N4Ig' })
  })

  it('falls back to the library for unknown hashes', () => {
    expect(parseRoute('')).toEqual({ name: 'library' })
    expect(parseRoute('#/nope')).toEqual({ name: 'library' })
    expect(parseRoute('#/play/')).toEqual({ name: 'library' })
  })

  it('never throws on plain ids', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[a-z0-9-]{1,20}$/), (id) => {
        expect(parseRoute(`#/play/${id}`)).toEqual({ name: 'play', id })
      }),
    )
  })
})