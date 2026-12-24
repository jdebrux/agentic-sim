import { describe, expect, it } from 'vitest'
import { keptInside, stack } from './stack'

const box = (x: number, y: number) => ({ x, y, width: 10, height: 5 })

describe('stack', () => {
  it('leaves boxes that are apart', () => {
    expect(stack([box(0, 0), box(10, 0), box(0, 5)], 'up')).toEqual([0, 0, 5])
  })

  it('moves a later box clear of every earlier one', () => {
    expect(stack([box(0, 0), box(4, 2), box(8, 1)], 'up')).toEqual([0, -5, -10])
    expect(stack([box(0, 0), box(4, 2), box(8, 1)], 'down')).toEqual([0, 5, 10])
  })
})

describe('keptInside', () => {
  it('moves a label off either edge, and no other', () => {
    expect([keptInside(50, 20, 0, 100), keptInside(90, 20, 0, 100), keptInside(-5, 20, 0, 100)]).toEqual([50, 78, 2])
    expect(keptInside(300, 20, 200, 100)).toBe(278)
  })

  it('starts a label wider than the view at its left edge', () => {
    expect(keptInside(10, 200, 0, 100)).toBe(2)
  })
})
