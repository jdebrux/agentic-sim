import type { Slot } from './palette'

/** A horizontal run of one colour: the only primitive the art is drawn with. */
export interface Run {
  x: number
  y: number
  w: number
  slot: Slot
}

/** A sprite drawn as text. Each character maps to a palette slot; '.' is transparent. */
export interface PixelMap {
  rows: readonly string[]
  legend: Readonly<Record<string, Slot>>
}

export function mapRuns({ rows, legend }: PixelMap, atX = 0, atY = 0): Run[] {
  const runs: Run[] = []
  rows.forEach((row, y) => {
    let x = 0
    while (x < row.length) {
      const char = row.charAt(x)
      let end = x + 1
      while (row.charAt(end) === char) end++
      if (char !== '.') {
        const slot = legend[char]
        if (!slot) throw new Error(`no palette slot for "${char}"`)
        runs.push({ x: atX + x, y: atY + y, w: end - x, slot })
      }
      x = end
    }
  })
  return runs
}

export const TILE_W = 32
export const TILE_H = 16
export const ELEVATION = 8

export interface Material {
  top: Slot
  speck: Slot
  left: Slot
  right: Slot
}

export const MATERIALS = {
  grass: { top: 'grass', speck: 'grassLit', left: 'earth', right: 'earthDark' },
  path: { top: 'stone', speck: 'stoneLit', left: 'earth', right: 'earthDark' },
  cobble: { top: 'stoneLit', speck: 'stone', left: 'stone', right: 'stoneDark' },
  deck: { top: 'woodLit', speck: 'wood', left: 'wood', right: 'earthDark' },
  water: { top: 'water', speck: 'waterLit', left: 'waterDark', right: 'waterDark' },
} as const satisfies Record<string, Material>

/**
 * A 2:1 isometric block whose top diamond has its bounding box at (x, y), with
 * side faces `depth` pixels tall. Built column by column so edges step exactly
 * two across per one down.
 */
export function blockRuns(material: Material, x: number, y: number, depth: number): Run[] {
  const runs: Run[] = []
  for (let col = 0; col < TILE_W; col++) {
    const fromEdge = Math.min(col, TILE_W - 1 - col)
    const top = Math.ceil((TILE_H - 2 - fromEdge) / 2)
    const bottom = TILE_H - 1 - top
    for (let row = top; row <= bottom; row++) {
      // Sparse, repeatable texture so large areas don't read as flat.
      const speck = (col * 7 + row * 13) % 23 === 0
      runs.push({ x: x + col, y: y + row, w: 1, slot: speck ? material.speck : material.top })
    }
    for (let d = 1; d <= depth; d++) {
      const face = col < TILE_W / 2 ? material.left : material.right
      runs.push({ x: x + col, y: y + bottom + d, w: 1, slot: d === depth ? 'ink' : face })
    }
  }
  return runs
}
