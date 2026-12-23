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
/** The shortest a waterfall hangs below its crust. */
const FALL = 28

export interface Underside {
  /** The screen x that divides the island's lit side from its shaded side. */
  middle: number
  /** Rock drawn once, behind the island. */
  rock: Run[]
  /** True if the crust of earth is one even band. */
  even?: boolean
}

export type RockStyle = 'columns' | 'crag'

/** The lowest point of the outline in each pixel column, ignoring height. */
function lowestEdge(map: HeightMap, cols: number, rows: number, origin: { x: number; y: number }) {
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
  return lowest
}

/**
 * The rock under a map of cols×rows cells, drawn from the given origin: large
 * isometric blocks, shallow at the tips and deep in the middle. Each block shows
 * a lit left face, a shaded right face and a smaller stepped tip.
 */
export function underside(
  map: HeightMap,
  cols: number,
  rows: number,
  origin: { x: number; y: number },
  middle: number,
): Underside {
  const lowest = lowestEdge(map, cols, rows, origin)
  const left = Math.min(...lowest.keys())
  const right = Math.max(...lowest.keys())
  const half = (right - left) / 2
  const depth = Math.min(96, half * 0.4)
  // A bigger island needs bigger blocks, or they read as organ pipes.
  const scale = Math.max(1, Math.min(2.2, half / 200))
  /** 0 at the tips of the island, 1 in the middle. */
  const central = (x: number) => Math.max(0, 1 - (Math.abs(x - left - half) / half) ** 1.6)
  const taper = (x: number) => 20 + depth * central(x)
  const edge = (x: number) => lowest.get(Math.max(left, Math.min(right, x))) ?? 0

  // A thin backing closes the gaps between blocks.
  const pixels = new Map<number, { bottom: number; slot: Slot }>()
  for (const [x, y] of lowest) {
    pixels.set(x, { bottom: Math.round(y + CRUST + taper(x) * 0.62), slot: x < middle ? 'rockDark' : 'shade' })
  }

  const blocks: { from: number; width: number; bottom: number }[] = []
  for (let from = left, i = 0; from < right; i++) {
    // Wider towards the middle, or the lowest point looks like stilts.
    const width = Math.round((24 + Math.floor(random(41, i, 0) * 4) * 10) * (1 + central(from) * 0.6) * scale)
    const centre = Math.min(right, from + Math.floor(width / 2))
    const bottom = Math.round(edge(centre) + CRUST + taper(centre) * (0.72 + random(43, i, 0) * 0.28))
    blocks.push({ from, width, bottom })
    const tip = Math.round(width * 0.45)
    const offset = Math.round(random(45, i, 0) * (width - tip))
    blocks.push({ from: from + offset, width: tip, bottom: bottom + 10 + Math.round(random(47, i, 0) * 10) })
    from += width - 6
  }
  // Longer blocks stand in front of shorter ones.
  for (const { from, width, bottom } of blocks.sort((a, b) => a.bottom - b.bottom)) {
    const ridge = from + width / 2
    for (let x = from; x < Math.min(from + width, right + 1); x++) {
      const y = bottom - Math.floor(Math.abs(x - ridge) / 2)
      const behind = pixels.get(x)
      // A block only shows where it reaches past what is already there.
      if (behind && y > behind.bottom - 24)
        pixels.set(x, { bottom: Math.max(y, behind.bottom), slot: x < ridge ? 'rock' : 'rockDark' })
    }
  }

  const rock: Run[] = []
  for (const [x, { bottom, slot }] of pixels) {
    for (let y = edge(x); y <= bottom; y++) rock.push({ x, y, w: 1, slot: y === bottom ? 'ink' : slot })
  }
  return { middle, rock }
}

/**
 * Where the rock's outline turns: across the island from 0 to 1, and how far it
 * hangs there. A few uneven points, so it reads as broken rock and not a cone.
 */
const OUTLINE: readonly (readonly [number, number])[] = [
  [0, 0.04],
  [0.09, 0.3],
  [0.15, 0.22],
  [0.24, 0.62],
  [0.3, 0.5],
  [0.41, 0.74],
  [0.49, 1],
  [0.55, 0.97],
  [0.61, 0.66],
  [0.7, 0.8],
  [0.76, 0.46],
  [0.85, 0.4],
  [0.91, 0.18],
  [1, 0.04],
]

function outlineAt(across: number): number {
  const next = OUTLINE.findIndex(([at]) => at >= across)
  const [x1, y1] = OUTLINE[Math.max(1, next)] as readonly [number, number]
  const [x0, y0] = OUTLINE[Math.max(1, next) - 1] as readonly [number, number]
  return y0 + (y1 - y0) * ((across - x0) / (x1 - x0))
}

/** A small rock adrift below the island: a lit face, a shaded face and a point. */
function adrift(cx: number, top: number, width: number): Run[] {
  const runs: Run[] = []
  const half = width / 2
  for (let j = -half; j < half; j++) {
    const rim = Math.round((half - Math.abs(j)) / 2)
    const bottom = top + Math.round((half - Math.abs(j)) * 1.3)
    for (let y = top - rim; y <= bottom; y++) {
      const slot = y === top - rim || y === bottom ? 'ink' : y < top + rim ? 'cragLit' : j < 0 ? 'crag' : 'cragDeep'
      runs.push({ x: cx + j, y, w: 1, slot })
    }
  }
  return runs
}

/**
 * The underside as one piece of rock: lit on the left, shaded on the right and
 * darker towards its points, cut into blocks and ledges.
 */
export function crag(
  map: HeightMap,
  cols: number,
  rows: number,
  origin: { x: number; y: number },
  middle: number,
): Underside {
  const lowest = lowestEdge(map, cols, rows, origin)
  const left = Math.min(...lowest.keys())
  const right = Math.max(...lowest.keys())
  const width = right - left
  const deepest = width * 0.17

  // Overlapping blocks, each with a corner to the front: deep ones make the
  // outline and shallow ones stand before them. Every edge MUST be vertical or
  // 2:1, as on the rest of the island.
  const blocks: { ridge: number; half: number; corner: number }[] = []
  for (const [tier, share] of [1, 0.55].entries()) {
    for (let ridge = left + tier * WIDE * 3, i = 0; ridge <= right + 40; i++) {
      const half = WIDE * (5 + Math.floor(random(61 + tier, i, 0) * 3))
      const at = Math.max(left, Math.min(right, ridge))
      const hang = 24 + Math.round((outlineAt((at - left) / width) * deepest * share) / 8) * 8
      blocks.push({ ridge, half, corner: (lowest.get(at) ?? 0) + CRUST + hang })
      // Close enough to overlap, so no sky shows between them.
      ridge += WIDE * (4 + Math.floor(random(63 + tier, i, 0) * 4))
    }
  }

  const ends = new Map<number, number>()
  const rock: Run[] = []
  const tones = ['cragLit', 'crag', 'cragDark', 'cragDeep'] as const
  for (const [x, edge] of lowest) {
    const faces = blocks
      .filter((block) => Math.abs(x - block.ridge) <= block.half)
      .map((block) => ({ ridge: block.ridge, bottom: block.corner - Math.floor(Math.abs(x - block.ridge) / 2) }))
      // The shallowest block is nearest the front.
      .sort((a, b) => a.bottom - b.bottom)
    const bottom = Math.max(edge + CRUST + 8, faces.at(-1)?.bottom ?? 0)
    ends.set(x, bottom)
    // Starts behind the crust, or sky shows where the two edges step apart.
    for (let y = edge + CRUST - 3; y <= bottom; y++) {
      const n = faces.findIndex((face) => face.bottom >= y)
      const front = faces[n]
      const lit = x < (front?.ridge ?? x)
      let tone = (x < middle ? 0 : 2) + (lit ? 0 : 1)
      // A lit lip along the foot of each block, and its shadow on the one behind.
      if (front && front.bottom < bottom && front.bottom - y < 2) tone -= 1
      const above = faces[n - 1]
      if (above && above.bottom > edge + CRUST && y - above.bottom <= 5) tone += 1
      const slot = y < edge + CRUST + 5 ? 'cragDeep' : (tones[Math.max(0, Math.min(3, tone))] as Slot)
      rock.push({ x, y, w: 1, slot })
    }
  }

  // Outlines the bottom, and the sides of any block that hangs past its neighbour.
  for (const [x, bottom] of ends) {
    // Past the island's ends there is no rock, only the side of the last column.
    const open = (lowest.get(x) ?? 0) + CRUST
    const beside = Math.min(ends.get(x - 1) ?? open, ends.get(x + 1) ?? open)
    for (let y = Math.min(bottom, beside + 1); y <= bottom; y++) rock.push({ x, y, w: 1, slot: 'ink' })
  }

  const under = (across: number, gap: number) => {
    const x = Math.round(left + width * across)
    return { x, y: (ends.get(x) ?? 0) + gap }
  }
  for (const [across, gap, size] of [
    [0.3, 36, 30],
    [0.68, 28, 44],
    [0.82, 52, 20],
  ] as const) {
    const at = under(across, gap)
    rock.push(...adrift(at.x, at.y, size))
  }

  return { middle, rock, even: true }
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
    // The outline shows a crust of earth over the rock. Water keeps falling past it.
    const ragged = under.even ? 0 : Math.floor(random(19, Math.floor(px / 8), 1) * 3) * 3
    const crust = cell.level * STEP + CRUST + ragged
    const falls = !front && cell.ground === 'water'
    // Each thin strand of a fall ends at its own length, then drips once.
    const strand = Math.floor(px / 3)
    const outline = falls ? crust + FALL + Math.floor(random(23, strand, 0) * 5) * 5 : crust
    const depth = front ? (cell.level - front.level) * STEP : outline
    for (let d = 1; d <= depth; d++) {
      const y = top + TALL - 1 - edge + d
      // The curved outline steps back and forth, so shading it by facing would stripe it.
      const west = front ? lit : px < under.middle
      const tip = falls && d > depth - 3
      runs.push({ x: px, y, w: 1, slot: tip ? 'waterLit' : face(material, cell.ground, west, px) })
    }
    if (falls && px % 3 === 0) {
      const y = top + TALL - 1 - edge + depth + 4 + Math.floor(random(25, strand, 0) * 4) * 3
      runs.push({ x: px, y, w: 1, slot: 'waterLit' }, { x: px, y: y + 1, w: 1, slot: 'water' })
    }
  }

  return runs
}
