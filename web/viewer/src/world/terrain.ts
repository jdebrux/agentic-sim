/**
 * Draws a height map. Each tile looks at its neighbours to decide which cliffs,
 * edges, shadows and falls it needs, so a map only states height and ground.
 */
import type { Slot } from '../art/palette'
import type { Run } from '../art/pixels'
import type { Model } from '../art/solid'
import { noise, random } from './noise'

/** Pixels per level: a full cube on 32×16 tiles. */
export const STEP = 16
/** Each tile is drawn as CUT×CUT cells, so edges needn't follow the tile grid. */
export const CUT = 4
const WIDE = 32 / CUT
const TALL = WIDE / 2

export type Ground = 'grass' | 'path' | 'rock' | 'water' | 'stairs'

export interface Cell {
  ground: Ground
  level: number
}

export type HeightMap = (col: number, row: number) => Cell | undefined

interface Surface {
  top: Slot
  speck: Slot
  /** Back edges, where the light catches. */
  rim: Slot
  /** Ground at the foot of a cliff. */
  shadow: Slot
}

const SURFACES: Record<Ground, Surface> = {
  grass: { top: 'grass', speck: 'grassLit', rim: 'grassLit', shadow: 'grassDark' },
  path: { top: 'stoneLit', speck: 'stone', rim: 'cream', shadow: 'stone' },
  stairs: { top: 'stoneLit', speck: 'stone', rim: 'cream', shadow: 'stone' },
  rock: { top: 'stone', speck: 'stoneLit', rim: 'stoneLit', shadow: 'stoneDark' },
  water: { top: 'water', speck: 'waterLit', rim: 'waterLit', shadow: 'waterDark' },
}

/** A pixel on a cliff face. `d` counts down from the lip and `height` is above water level. */
function face(cell: Cell, lit: boolean, x: number, d: number, height: number): Slot {
  if (cell.ground === 'water') {
    const streak = random(11, x, 0)
    if (d <= 2) return 'cloud'
    if (streak < 0.25) return 'waterLit'
    return lit && streak > 0.4 ? 'water' : 'waterDark'
  }
  const lip = 2 + Math.floor(random(12, x, cell.level) * 4)
  if (cell.ground !== 'rock' && d <= lip) {
    if (d === lip) return 'grassDark'
    return lit ? 'grass' : 'grassDark'
  }
  if (cell.ground !== 'rock' && d <= lip + 10 && height >= -8) {
    if (random(13, x, d) < 0.06) return lit ? 'stone' : 'stoneDark'
    return lit ? 'earth' : 'earthDark'
  }
  // Uneven courses of rock, darkening with depth so the underside recedes.
  const course = Math.floor((height + 512) / 9)
  const deep = height < -20
  const seam = (height + 512) % 9 === 0 && random(18, Math.floor(x / 7), course) < 0.65
  const joint = (x + Math.floor(random(19, course, 0) * 17)) % 17 === 0
  if (seam || joint) return lit && !deep ? 'stoneDark' : 'shade'
  if (deep) return lit ? 'stoneDark' : 'shade'
  return lit ? 'stone' : 'stoneDark'
}

/** One tile's worth of steps, climbing towards the back right. */
export const STAIRS: Model = {
  from: [0, 0, 0],
  to: [8, 8, 8],
  at: (_x, y, z) => (z < 8 - 2 * Math.floor(y / 2) ? { top: 'cream', left: 'stone', right: 'stoneDark' } : null),
}

/**
 * A map at cell resolution whose borders wander off the tile grid. Stairs and
 * their surroundings MUST stay square, or the steps won't meet the ground.
 */
export function organic(map: HeightMap, seed: number): HeightMap {
  const square = (col: number, row: number) =>
    [-1, 0, 1].some((dc) => [-1, 0, 1].some((dr) => map(col + dc, row + dr)?.ground === 'stairs'))
  return (col, row) => {
    const tile = [Math.floor(col / CUT), Math.floor(row / CUT)] as const
    if (square(...tile)) return map(...tile)
    const dx = Math.round((noise(seed, col / 4, row / 4) - 0.5) * 6)
    const dy = Math.round((noise(seed + 5, col / 4, row / 4) - 0.5) * 6)
    const bent = map(Math.floor((col + dx) / CUT), Math.floor((row + dy) / CUT))
    // A path keeps its straight edges except where it meets a change of height.
    const straight = map(...tile)
    const path = straight?.ground === 'path' || bent?.ground === 'path'
    return path && straight?.level === bent?.level ? straight : bent
  }
}

/** One cell whose top vertex is at (x, y) on screen for level 0. */
export function cellRuns(map: HeightMap, col: number, row: number, x: number, y: number): Run[] {
  const cell = map(col, row)
  if (!cell) return []
  const runs: Run[] = []
  const surface = SURFACES[cell.ground]
  const top = y - cell.level * STEP
  const backLeft = map(col - 1, row)
  const backRight = map(col, row - 1)
  const frontLeft = map(col, row + 1)
  const frontRight = map(col + 1, row)
  const underside = 22 + Math.floor(random(14, Math.floor(col / CUT), Math.floor(row / CUT)) * 22)

  for (let i = 0; i < WIDE; i++) {
    const px = x - WIDE / 2 + i
    const lit = i < WIDE / 2
    const edge = Math.ceil((TALL - 2 - Math.min(i, WIDE - 1 - i)) / 2)
    const back = lit ? backLeft : backRight
    const higher = back !== undefined && back.level > cell.level
    const lower = back === undefined || back.level < cell.level

    for (let j = edge; j <= TALL - 1 - edge; j++) {
      const speck = random(15, px, top + j) < 0.07
      let slot: Slot = speck ? surface.speck : surface.top
      if (lower && j === edge && cell.ground !== 'water') slot = surface.rim
      if (higher && j - edge < 5) {
        // Falling water foams where it lands; a cliff casts shade.
        const foam = cell.ground === 'water' && back.ground === 'water'
        if (foam && random(16, px, j) < 0.7 - (j - edge) * 0.12) slot = 'cloud'
        else if (!foam && (j - edge < 3 || (i + j) % 2 === 0)) slot = surface.shadow
      }
      runs.push({ x: px, y: top + j, w: 1, slot })
    }

    const front = lit ? frontLeft : frontRight
    const depth = front ? (cell.level - front.level) * STEP : cell.level * STEP + underside
    for (let d = 1; d <= depth; d++) {
      let slot = face(cell, lit, px, d, cell.level * STEP - d)
      // Water off the island's edge thins into spray.
      if (!front && cell.ground === 'water' && d > depth - 12 && random(17, px, d) < 0.5) continue
      if (!front && d === depth && cell.ground !== 'water') slot = 'ink'
      runs.push({ x: px, y: top + TALL - 1 - edge + d, w: 1, slot })
    }
  }
  return runs
}
