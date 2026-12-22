import type { Graphics } from 'pixi.js'
import { useCallback } from 'react'

/** The only colours the calibration pattern draws. Any other on-screen colour means blending. */
export const CALIBRATION_PALETTE = {
  dark: 0x14121c,
  light: 0x2b2738,
  grid: 0x4a4560,
  tileTop: 0x7fb069,
  tileEdge: 0x3f6b3a,
  marker: 0xf2c14e,
} as const

export const CALIBRATION_SIZE = { width: 96, height: 64 } as const

const CELL = 8
const TILE_W = 32
const TILE_H = TILE_W / 2

/**
 * Calibration pattern for the pixel-perfect harness: a checkerboard of 8 px
 * cells, 1 px grid lines, single-pixel markers, and one 2:1 isometric tile
 * built row by row the way pixel artists draw them (two steps across per
 * step down). Blur, sub-pixel offsets or non-integer scaling show up as
 * smeared edges or stray colours.
 */
export function PixelGrid() {
  const draw = useCallback((g: Graphics) => {
    const { width, height } = CALIBRATION_SIZE
    const p = CALIBRATION_PALETTE
    g.clear()

    for (let y = 0; y < height; y += CELL) {
      for (let x = 0; x < width; x += CELL) {
        g.rect(x, y, CELL, CELL).fill((x / CELL + y / CELL) % 2 === 0 ? p.dark : p.light)
      }
    }
    for (let x = 0; x < width; x += CELL * 4) g.rect(x, 0, 1, height).fill(p.grid)
    for (let y = 0; y < height; y += CELL * 4) g.rect(0, y, width, 1).fill(p.grid)

    // 2:1 isometric diamond, one horizontal run per row.
    const left = (width - TILE_W) / 2
    const top = (height - TILE_H) / 2
    for (let row = 0; row < TILE_H; row++) {
      const fromEdge = row < TILE_H / 2 ? row : TILE_H - 1 - row
      const half = 2 * (fromEdge + 1)
      const x0 = left + TILE_W / 2 - half
      g.rect(x0, top + row, half * 2, 1).fill(p.tileTop)
      g.rect(x0, top + row, 2, 1).fill(p.tileEdge)
      g.rect(x0 + half * 2 - 2, top + row, 2, 1).fill(p.tileEdge)
    }

    for (const [x, y] of [
      [2, 2],
      [width - 3, 2],
      [2, height - 3],
      [width - 3, height - 3],
    ] as const) {
      g.rect(x, y, 1, 1).fill(p.marker)
    }
  }, [])

  return <pixiGraphics draw={draw} />
}
