import { describe, expect, it } from 'vitest'
import type { Point } from './walk'
import { createWalks } from './walks'

const straight = (from: Point, to: Point) => [from, to]
const here = { x: 0, y: 0 }
const there = { x: 100, y: 0 }

describe('walks', () => {
  it('puts a newcomer straight on its spot', () => {
    expect(createWalks(straight, false)('a', there, 0)).toEqual(there)
  })

  it('walks to a new spot and stops there', () => {
    const at = createWalks(straight, false)
    at('a', here, 0)
    expect(at('a', there, 1000)).toEqual(here)
    expect(at('a', there, 1750)).toEqual({ x: 50, y: 0 })
    expect(at('a', there, 9000)).toEqual(there)
  })

  it('turns back from wherever it has got to', () => {
    const at = createWalks(straight, false)
    at('a', here, 0)
    at('a', there, 0)
    expect(at('a', here, 750)).toEqual({ x: 50, y: 0 })
    expect(at('a', here, 9000)).toEqual(here)
  })

  it('jumps when motion is reduced', () => {
    const at = createWalks(straight, true)
    at('a', here, 0)
    expect(at('a', there, 0)).toEqual(there)
  })
})
