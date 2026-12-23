import type { Graphics } from 'pixi.js'
import { useCallback } from 'react'
import { BRANDS, type Brand, lookFor } from './creature'
import { CREATURE_BOX, creatureRuns } from './drawCreature'
import { PALETTES, type Palette, type Slot } from './palette'
import { blockRuns, colourOf, ELEVATION, MATERIALS, type Material, mapRuns, type Run, TILE_H, TILE_W } from './pixels'
import { HOUSE, LANTERN, TREE } from './sprites'

export const SHEET_SIZE = { width: 480, height: 270 } as const

/** Sample terrain, back to front: G grass, P path, C cobble, D deck, W water; digit = height. */
const TERRAIN = [
  ['G2', 'G2', 'G2', 'C1', 'C1', 'G1', 'G1'],
  ['G2', 'G2', 'C1', 'C1', 'C1', 'G1', 'G1'],
  ['G1', 'P1', 'P1', 'P1', 'C1', 'C1', 'G1'],
  ['G1', 'G1', 'G1', 'P1', 'P1', 'G1', 'G1'],
  ['W0', 'W0', 'W0', 'D1', 'W0', 'W0', 'G1'],
  ['W0', 'W0', 'W0', 'D1', 'W0', 'W0', 'W0'],
]

const BY_CODE: Record<string, Material> = {
  G: MATERIALS.grass,
  P: MATERIALS.path,
  C: MATERIALS.cobble,
  D: MATERIALS.deck,
  W: MATERIALS.water,
}

const ORIGIN = { x: 232, y: 92 }
const BASE_DEPTH = 10

/** Screen position of a grid cell's top diamond. */
function cell(col: number, row: number) {
  const code = TERRAIN[row]?.[col] ?? 'W0'
  const level = Number(code.charAt(1))
  return {
    x: ORIGIN.x + ((col - row) * TILE_W) / 2,
    y: ORIGIN.y + ((col + row) * TILE_H) / 2 - level * ELEVATION,
    level,
    material: BY_CODE[code.charAt(0)] ?? MATERIALS.water,
  }
}

interface Prop {
  col: number
  row: number
  draw: (x: number, y: number) => Run[]
  height: number
  width: number
}

const CAST = Object.keys(BRANDS) as Brand[]

const creature = (brand: Brand, col: number, row: number): Prop => ({
  col,
  row,
  width: CREATURE_BOX.width,
  height: CREATURE_BOX.height - 2,
  draw: (x, y) => creatureRuns(lookFor(brand, brand), x, y),
})

const PROPS: readonly Prop[] = [
  { col: 3, row: 0, width: 32, height: 17, draw: (x, y) => mapRuns(HOUSE, x, y) },
  { col: 0, row: 1, width: 16, height: 12, draw: (x, y) => mapRuns(TREE, x, y) },
  { col: 5, row: 2, width: 5, height: 11, draw: (x, y) => mapRuns(LANTERN, x, y) },
  { col: 1, row: 3, width: 5, height: 11, draw: (x, y) => mapRuns(LANTERN, x, y) },
  creature('anthropic', 2, 2),
  creature('openai', 4, 2),
  creature('google', 3, 4),
]

/** A dithered pool of lantern light: whole pixels in a palette colour, never alpha. */
function lightPool(cx: number, cy: number): Run[] {
  const runs: Run[] = []
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -11; dx <= 11; dx++) {
      if ((dx / 11) ** 2 + (dy / 5) ** 2 <= 1 && (dx + dy) % 2 === 0) {
        runs.push({ x: cx + dx, y: cy + dy, w: 1, slot: 'gold' })
      }
    }
  }
  return runs
}

/** Everything on the sheet, in paint order. */
export function sheetRuns(mode: 'day' | 'night'): Run[] {
  const runs: Run[] = []
  const rect = (x: number, y: number, w: number, h: number, slot: Slot) => {
    for (let row = 0; row < h; row++) runs.push({ x, y: y + row, w, slot })
  }

  rect(0, 0, SHEET_SIZE.width, SHEET_SIZE.height, 'sky')
  for (const [x, y, w] of [
    [24, 74, 46],
    [382, 92, 62],
    [56, 188, 38],
  ] as const) {
    rect(x + 8, y - 3, w - 20, 3, 'cloud')
    rect(x, y, w, 5, 'cloud')
  }

  // Palette swatches, in declaration order.
  const slots = Object.keys(PALETTES.day) as Slot[]
  slots.forEach((slot, i) => {
    rect(16 + i * 14, 8, 13, 14, 'ink')
    rect(17 + i * 14, 9, 11, 12, slot)
  })

  // One block per ground material.
  Object.values(MATERIALS).forEach((material, i) => {
    runs.push(...blockRuns(material, 16 + i * 40, 32, ELEVATION))
  })

  // The assembled scene: terrain back to front, then props sorted by depth.
  const cells = TERRAIN.flatMap((line, row) => line.map((_, col) => ({ col, row })))
  cells.sort((a, b) => a.col + a.row - (b.col + b.row))
  for (const { col, row } of cells) {
    const { x, y, level, material } = cell(col, row)
    runs.push(...blockRuns(material, x, y, BASE_DEPTH + level * ELEVATION))
    for (const prop of PROPS.filter((p) => p.col === col && p.row === row)) {
      const footX = x + TILE_W / 2
      const footY = y + TILE_H / 2 + 2
      if (mode === 'night' && prop.width === 5) runs.push(...lightPool(footX, footY))
    }
  }
  for (const prop of [...PROPS].sort((a, b) => a.col + a.row - (b.col + b.row))) {
    const { x, y } = cell(prop.col, prop.row)
    runs.push(...prop.draw(x + TILE_W / 2 - Math.floor(prop.width / 2), y + TILE_H / 2 + 2 - prop.height))
  }

  // The designed cast at true size.
  CAST.forEach((brand, i) => {
    runs.push(...creatureRuns(lookFor(brand, brand), 12 + i * 28, 232))
  })

  return runs
}

export function StyleSheet({ mode }: { mode: 'day' | 'night' }) {
  const draw = useCallback(
    (g: Graphics) => {
      const palette: Palette = PALETTES[mode]
      g.clear()
      for (const run of sheetRuns(mode)) g.rect(run.x, run.y, run.w, 1).fill(colourOf(run.slot, palette))
    },
    [mode],
  )
  return <pixiGraphics draw={draw} />
}
