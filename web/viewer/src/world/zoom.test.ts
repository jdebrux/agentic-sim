import { describe, expect, it } from 'vitest'
import { MAX_ZOOM, MIN_ZOOM, startingZoom, viewAt } from './zoom'

describe('zoom', () => {
  it('starts near the same amount of world on any screen', () => {
    expect(startingZoom(800, 1)).toBe(2)
    expect(startingZoom(800, 2)).toBe(4)
  })

  it('stays within its limits', () => {
    expect(startingZoom(100, 1)).toBe(MIN_ZOOM)
    expect(startingZoom(9000, 2)).toBe(MAX_ZOOM)
  })

  it('covers the whole space', () => {
    expect(viewAt({ width: 1001, height: 700 }, 2, 3)).toEqual({ width: 668, height: 467 })
  })
})
