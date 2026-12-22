import { describe, expect, it } from 'vitest'
import { PALETTES } from './palette'
import { blockRuns, MATERIALS, mapRuns, TILE_W } from './pixels'
import { sheetRuns } from './StyleSheet'
import { HOUSE, LANTERN, TREE } from './sprites'

describe('palette', () => {
  it('stays within 32 colours and swaps slot for slot', () => {
    for (const palette of Object.values(PALETTES)) {
      expect(new Set(Object.values(palette)).size).toBeLessThanOrEqual(32)
      expect(Object.keys(palette)).toEqual(Object.keys(PALETTES.day))
    }
  })
})

describe('sprites', () => {
  it('have rows of one width', () => {
    for (const sprite of [HOUSE, LANTERN, TREE]) expect(new Set(sprite.rows.map((r) => r.length)).size).toBe(1)
  })

  it('refuse characters the legend does not name', () => {
    expect(() => mapRuns({ rows: ['x'], legend: {} })).toThrow(/no palette slot/)
  })
})

describe('isometric block', () => {
  it('steps exactly two across per one down', () => {
    const top = blockRuns(MATERIALS.grass, 0, 0, 0)
    const widths = Array.from({ length: 16 }, (_, y) => top.filter((r) => r.y === y).length)
    expect(widths).toEqual([4, 8, 12, 16, 20, 24, 28, 32, 32, 28, 24, 20, 16, 12, 8, 4])
    expect(Math.max(...top.map((r) => r.x)) + 1).toBe(TILE_W)
  })
})

describe('style sheet', () => {
  it('fits its buffer', () => {
    for (const run of sheetRuns('night')) {
      expect(run.x).toBeGreaterThanOrEqual(0)
      expect(run.x + run.w).toBeLessThanOrEqual(480)
      expect(run.y).toBeGreaterThanOrEqual(0)
      expect(run.y).toBeLessThan(270)
    }
  })
})
