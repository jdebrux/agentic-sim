import { describe, expect, it } from 'vitest'
import { stack } from './stack'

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
