/**
 * Draws a height map. Each tile looks at its neighbours to decide which cliffs,
 * edges, shadows and falls it needs, so a map only states height and ground.
 */
import type { Slot } from '../art/palette'
import { MATERIALS, type Material, type Run } from '../art/pixels'
import type { Model } from '../art/solid'
import { noise, random } from './noise'

/** Pixels per level: a full cube on 32×16 tiles. */
export const STEP = 16
/** Each tile is drawn as CUT×CUT cells, so edges needn't follow the tile grid. */
export const CUT = 4
const WIDE = 32 / CUT
const TALL = WIDE / 2

export type Ground = 'grass' | 'forest' | 'grove' | 'path' | 'rock' | 'water' | 'stairs'

export interface Cell {
  ground: Ground
  level: number
}

export type HeightMap = (col: number, row: number) => Cell | undefined

const SURFACES: Record<Ground, Material> = {
  grass: MATERIALS.grass,
  forest: { top: 'grassDark', speck: 'grass', left: 'earth', right: 'earthDark' },
  grove: { top: 'grass', speck: 'blossom', left: 'earth', right: 'earthDark' },
  path: MATERIALS.path,
  stairs: MATERIALS.path,
  rock: MATERIALS.cobble,
  water: MATERIALS.water,
}

/** A pixel on a cliff face. Falls get thin streaks every few pixels. */
function face(material: Material, ground: Ground, lit: boolean, x: number): Slot {
  if (ground === 'water' && [4, 9].includes(((x % 16) + 16) % 16)) return 'waterLit'
  return lit ? material.left : material.right
}

/** Earth left on the island's outline below level 0, before bare rock starts. */
const CRUST = 12

const CHUNK = 24
/** How far, in pixels, the outline is averaged so the rock's lower edge stays calm. */
const SMOOTHING = 32

export interface Underside {
  /** The screen x that divides the island's lit side from its shaded side. */
  middle: number
  /** The screen y where the rock ends in the pixel column at x. */
  base: (x: number) => number
}

/**
 * The shape under a map of cols×rows cells, drawn from the given origin. Its
 * lower edge follows the outline loosely, not cell by cell.
 */
export function underside(
  map: HeightMap,
  cols: number,
  rows: number,
  origin: { x: number; y: number },
  middle: number,
): Underside {
  // The lowest point of the outline in each pixel column, ignoring height.
  const lowest = new Map<number, number>()
  for (let col = 0; col < cols; col++) {
    for (let row = 0; row < rows; row++) {
      if (!map(col, row)) continue
      for (let i = 0; i < WIDE; i++) {
        const x = origin.x + (col - row) * (WIDE / 2) - WIDE / 2 + i
        const y = origin.y + (col + row) * (TALL / 2) + TALL - 1
        lowest.set(x, Math.max(y, lowest.get(x) ?? y))
      }
    }
  }

  const base = (x: number) => {
    let sum = 0
    let count = 0
    for (let near = x - SMOOTHING; near <= x + SMOOTHING; near++) {
      const y = lowest.get(near)
      if (y === undefined) continue
      sum += y
      count++
    }
    const swell = Math.max(0, 1 - Math.abs(x - middle) / 480) * 28
    return Math.round(sum / Math.max(1, count) + 36 + swell + random(17, Math.floor(x / CHUNK), 0) * 16)
  }
  const cache = new Map<number, number>()
  return {
    middle,
    base: (x) => {
      const y = cache.get(x) ?? base(x)
      cache.set(x, y)
      return y
    },
  }
}
/** One tile's worth of steps, climbing towards the back right. */
export const STAIRS: Model = {
  from: [0, 0, 0],
  to: [8, 8, 8],
  at: (_x, y, z) => (z < 8 - 2 * Math.floor(y / 2) ? { top: 'cream', left: 'stone', right: 'stoneDark' } : null),
}

/** How square the island is: 2 is an ellipse, higher values approach the map's rectangle. */
const SQUARENESS = 3.2

/** Whether a point, in tiles, is within the island's outline. */
export function inside(col: number, row: number, size: { cols: number; rows: number }, seed: number): boolean {
  const across = Math.abs((col / size.cols) * 2 - 1)
  const down = Math.abs((row / size.rows) * 2 - 1)
  const wobble = (noise(seed + 9, col / 3, row / 3) - 0.5) * 0.3
  return across ** SQUARENESS + down ** SQUARENESS <= 1 + wobble
}

/**
 * A map at cell resolution. The island has one smooth, rounded outline, and the
 * borders inside it wander off the tile grid. Stairs and their surroundings
 * MUST stay square, or the steps won't meet the ground.
 */
export function organic(
  map: HeightMap,
  size: { cols: number; rows: number },
  seed: number,
  /** Tiles that MUST keep straight borders, besides those around stairs. */
  built: (col: number, row: number) => boolean = () => false,
): HeightMap {
  const clamp = (v: number, length: number) => Math.max(0, Math.min(length - 1, v))
  const tile = (col: number, row: number) =>
    map(clamp(Math.floor(col / CUT), size.cols), clamp(Math.floor(row / CUT), size.rows))
  const square = (col: number, row: number) =>
    [-1, 0, 1].some((dc) => [-1, 0, 1].some((dr) => tile(col + dc * CUT, row + dr * CUT)?.ground === 'stairs'))

  return (col, row) => {
    // Nothing exists past the map: a cell that claims to, but is never drawn,
    // would leave its neighbour without a cliff.
    if (col < 0 || row < 0 || col >= size.cols * CUT || row >= size.rows * CUT) return undefined
    if (!inside((col + 0.5) / CUT, (row + 0.5) / CUT, size, seed)) return undefined

    const straight = tile(col, row)
    if (built(Math.floor(col / CUT), Math.floor(row / CUT)) || square(col, row)) return straight
    const dx = Math.round((noise(seed, col / 4, row / 4) - 0.5) * 6)
    const dy = Math.round((noise(seed + 5, col / 4, row / 4) - 0.5) * 6)
    const bent = tile(col + dx, row + dy)
    // A path keeps its straight edges except where it meets a change of height.
    const path = straight?.ground === 'path' || bent?.ground === 'path'
    return path && straight?.level === bent?.level ? straight : bent
  }
}

/** One cell whose top vertex is at (x, y) on screen for level 0. */
export function cellRuns(map: HeightMap, col: number, row: number, x: number, y: number, under: Underside): Run[] {
  const cell = map(col, row)
  if (!cell) return []
  const runs: Run[] = []
  const material = SURFACES[cell.ground]
  const top = y - cell.level * STEP
  const frontLeft = map(col, row + 1)
  const frontRight = map(col + 1, row)
  for (let i = 0; i < WIDE; i++) {
    const px = x - WIDE / 2 + i
    const lit = i < WIDE / 2
    const edge = Math.ceil((TALL - 2 - Math.min(i, WIDE - 1 - i)) / 2)

    for (let j = edge; j <= TALL - 1 - edge; j++) {
      // The same sparse dot pattern as the flat tiles, repeating every 32×16.
      const speck = (((px % 32) + 32) % 32) * 7 + ((((top + j) % 16) + 16) % 16) * 13
      runs.push({ x: px, y: top + j, w: 1, slot: speck % 23 === 0 ? material.speck : material.top })
    }

    const front = lit ? frontLeft : frontRight
    // An outline face reaches the rock's lower edge, and never less than its own crust.
    const crust = cell.level * STEP + CRUST + Math.floor(random(19, Math.floor(px / 8), 1) * 3) * 3
    const hanging = Math.max(crust + 4, under.base(px) - (top + TALL - 1 - edge))
    const depth = front ? (cell.level - front.level) * STEP : hanging
    for (let d = 1; d <= depth; d++) {
      // The curved outline steps back and forth, so shading it by facing would stripe it.
      const west = front ? lit : px < under.middle
      const rock = !front && d > crust && cell.ground !== 'water'
      const slot =
        !front && d === depth ? 'ink' : rock ? (west ? 'rock' : 'rockDark') : face(material, cell.ground, west, px)
      runs.push({ x: px, y: top + TALL - 1 - edge + d, w: 1, slot })
    }
  }

  return runs
}
