import { describe, expect, it } from 'vitest'
import { integerScale } from './integerScale'

const base = { logicalWidth: 320, logicalHeight: 180, devicePixelRatio: 1 }

describe('integerScale', () => {
  it('picks the largest integer scale that fits', () => {
    expect(integerScale({ ...base, availableCssWidth: 1000, availableCssHeight: 1000 }).scale).toBe(3)
  })

  it('is limited by the tighter axis', () => {
    expect(integerScale({ ...base, availableCssWidth: 2000, availableCssHeight: 400 }).scale).toBe(2)
  })

  it('never goes below 1, even when the stage does not fit', () => {
    expect(integerScale({ ...base, availableCssWidth: 10, availableCssHeight: 10 }).scale).toBe(1)
  })

  it('measures in device pixels on high-DPR screens', () => {
    const s = integerScale({ ...base, devicePixelRatio: 2, availableCssWidth: 640, availableCssHeight: 360 })
    expect(s.scale).toBe(4)
    expect(s).toMatchObject({ cssWidth: 640, cssHeight: 360 })
  })

  it('maps each logical pixel to whole device pixels at fractional DPR', () => {
    const s = integerScale({ ...base, devicePixelRatio: 1.25, availableCssWidth: 800, availableCssHeight: 450 })
    expect(s.scale).toBe(3)
    expect(s.cssWidth * 1.25).toBe(320 * 3)
  })

  it('honours a fixed scale and floors fractional requests', () => {
    expect(integerScale({ ...base, availableCssWidth: 0, availableCssHeight: 0, fixedScale: 4 }).scale).toBe(4)
    expect(integerScale({ ...base, availableCssWidth: 0, availableCssHeight: 0, fixedScale: 2.7 }).scale).toBe(2)
  })

  it('rejects degenerate input', () => {
    expect(() => integerScale({ ...base, logicalWidth: 0, availableCssWidth: 1, availableCssHeight: 1 })).toThrow(
      RangeError,
    )
    expect(() => integerScale({ ...base, devicePixelRatio: 0, availableCssWidth: 1, availableCssHeight: 1 })).toThrow(
      RangeError,
    )
  })
})
