/**
 * Turns a seed and a set of hand-built landmarks into a tile map: one height and
 * one ground type per tile. No drawing happens here, so the generator can move
 * server-side unchanged in shape.
 *
 * Order matters. Everything that must be exact (landmarks, roads, the river) is
 * laid down first and fixed, then the rest of the land is fitted around it.
 */
import { noise, random } from './noise'
import { groups, trim } from './smooth'
import { inside } from './terrain'

export const WORLD_TILES = 40
export const SIZE = { cols: WORLD_TILES, rows: WORLD_TILES } as const
/** How far blossom reaches from the middle of the park, in tiles. */
export const GROVE_REACH = 10
export const SMALLEST_POND = 6
export const SUMMIT = 4

export type Kind = 'void' | 'water' | 'meadow' | 'forest' | 'grove' | 'rock' | 'cobble' | 'road' | 'bridge' | 'stairs'

export interface Tile {
  kind: Kind
  /** Ordinary land is 1. Water sits half a level below its banks. */
  level: number
}

export interface Point {
  col: number
  row: number
}

export interface Landmark {
  id: 'market' | 'plaza' | 'park'
  /** G grass, C cobble, P path, W water. */
  terrain: readonly string[]
}

export const LANDMARK_LEVEL: Record<Landmark['id'], number> = { market: 1, plaza: 1, park: 2 }

export type Decoration = 'tree' | 'pine' | 'blossom' | 'bush' | 'rock' | 'flowers'

export interface World {
  seed: number
  tiles: Tile[]
  /** Top-left tile of each landmark. */
  origins: Record<Landmark['id'], Point>
  /** Indexes of the tiles belonging to landmarks. */
  built: ReadonlySet<number>
  decorations: { kind: Decoration; col: number; row: number; dx: number; dy: number }[]
  /** Tiles walked from the market to the park, in order. */
  route: Point[]
}

export const tileAt = (world: Pick<World, 'tiles'>, col: number, row: number): Tile =>
  col >= 0 && row >= 0 && col < WORLD_TILES && row < WORLD_TILES
    ? (world.tiles[row * WORLD_TILES + col] as Tile)
    : { kind: 'void', level: 0 }

const indexOf = ({ col, row }: Point) => row * WORLD_TILES + col
const pointOf = (i: number): Point => ({ col: i % WORLD_TILES, row: Math.floor(i / WORLD_TILES) })

const beside = (i: number) => {
  const { col } = pointOf(i)
  return [col > 0 ? i - 1 : -1, col < WORLD_TILES - 1 ? i + 1 : -1, i - WORLD_TILES, i + WORLD_TILES].filter(
    (n) => n >= 0 && n < WORLD_TILES ** 2,
  )
}

/** Jitter of one tile either way. Larger values would let landmarks collide. */
const jitter = (seed: number, n: number) => Math.floor(random(seed, n, 99) * 3) - 1

/** High at the back of the island, low towards the viewer. */
function slope(seed: number, col: number, row: number): number {
  const depth = (col + row) / ((WORLD_TILES - 1) * 2)
  const rise = (0.54 - depth) * 8 + (noise(seed + 20, col / 7, row / 7) - 0.5) * 4
  return 1 + Math.max(0, Math.min(SUMMIT - 1, Math.round(rise)))
}

/** A straight run of tiles, both ends included. */
function line(from: Point, to: Point): Point[] {
  const length = Math.max(Math.abs(to.col - from.col), Math.abs(to.row - from.row))
  return Array.from({ length: length + 1 }, (_, i) => ({
    col: from.col + Math.sign(to.col - from.col) * i,
    row: from.row + Math.sign(to.row - from.row) * i,
  }))
}

/** Shortest path on flat ground that stays off the blocked tiles. */
function findPath(blocked: ReadonlySet<number>, from: Point, to: Point): Point[] {
  const came = new Map<number, number>([[indexOf(from), -1]])
  const queue = [indexOf(from)]
  for (const here of queue) {
    for (const next of beside(here)) {
      if (came.has(next) || (blocked.has(next) && next !== indexOf(to))) continue
      came.set(next, here)
      queue.push(next)
    }
  }
  const path: Point[] = []
  for (let at = indexOf(to); at >= 0; at = came.get(at) ?? -1) path.unshift(pointOf(at))
  return path
}

/** Lowers or raises `height[i]` for free tiles until a whole pass changes nothing. */
function settle(height: number[], fixed: ReadonlySet<number>, next: (i: number, around: number[]) => number) {
  let changed = true
  while (changed) {
    changed = false
    for (let i = 0; i < height.length; i++) {
      if (fixed.has(i)) continue
      const value = next(
        i,
        beside(i).map((n) => height[n] as number),
      )
      if (value !== height[i]) {
        height[i] = value
        changed = true
      }
    }
  }
}

/**
 * Fits the free tiles around the fixed ones so neighbours differ by at most one
 * level. The bounds come from the fixed tiles alone, so fitting can't stall.
 */
function fitTerrain(height: number[], fixed: ReadonlySet<number>) {
  const floor = height.map((level, i) => (fixed.has(i) ? level : 1))
  const ceiling = height.map((level, i) => (fixed.has(i) ? level : SUMMIT))
  settle(floor, fixed, (i, around) => Math.max(floor[i] as number, ...around.map((n) => n - 1)))
  settle(ceiling, fixed, (i, around) => Math.min(ceiling[i] as number, ...around.map((n) => n + 1)))
  height.forEach((level, i) => {
    if (!fixed.has(i)) height[i] = Math.max(floor[i] as number, Math.min(level, ceiling[i] as number))
  })
  settle(height, fixed, (i, around) =>
    Math.max(floor[i] as number, Math.min(height[i] as number, ...around.map((n) => n + 1))),
  )
}

export function generateWorld(seed: number, landmarks: readonly Landmark[]): World {
  const origins = {
    market: { col: 5 + jitter(seed, 1), row: 24 + jitter(seed, 2) },
    plaza: { col: 20 + jitter(seed, 3), row: 20 + jitter(seed, 4) },
    park: { col: 22 + jitter(seed, 5), row: 4 + jitter(seed, 6) },
  }
  const { market, plaza, park } = origins

  const height = Array.from({ length: WORLD_TILES ** 2 }, (_, i) => slope(seed, pointOf(i).col, pointOf(i).row))
  const kind: (Kind | undefined)[] = new Array(WORLD_TILES ** 2)
  const fixed = new Set<number>()
  const built = new Set<number>()
  const pin = (p: Point, level: number, as?: Kind) => {
    if (p.col < 0 || p.row < 0 || p.col >= WORLD_TILES || p.row >= WORLD_TILES) return
    height[indexOf(p)] = level
    fixed.add(indexOf(p))
    if (as) kind[indexOf(p)] = as
  }

  const codes: Record<string, Kind> = { G: 'meadow', C: 'cobble', P: 'road', W: 'water' }
  for (const { id, terrain } of landmarks) {
    const at = origins[id]
    terrain.forEach((text, row) => {
      ;[...text].forEach((code, col) => {
        const p = { col: at.col + col, row: at.row + row }
        pin(p, LANDMARK_LEVEL[id], codes[code] ?? 'meadow')
        built.add(indexOf(p))
      })
    })
  }

  // The harbour opens to the front edge of the island.
  for (let row = market.row + 11; row < WORLD_TILES; row++) {
    for (let col = market.col; col < market.col + 8; col++) pin({ col, row }, 1, 'water')
  }

  // Market to plaza is flat.
  const marketExit = { col: market.col + 12, row: market.row + 4 }
  const plazaWest = { col: plaza.col - 1, row: plaza.row + 4 }
  const toPlaza = findPath(built, marketExit, plazaWest)
  for (const p of toPlaza) pin(p, 1, 'road')

  // The park stands one level up. Steps only climb towards the back right.
  const foot = { col: park.col + 4, row: park.row + 11 }
  const plazaNorth = { col: plaza.col + 3, row: plaza.row - 1 }
  const toPark = findPath(new Set([...built, indexOf(foot)]), plazaNorth, { col: foot.col, row: foot.row + 1 })
  for (const p of toPark) pin(p, 1, 'road')
  pin(foot, 1, 'stairs')

  // A lookout path climbs the highland, one flight every few tiles.
  const lane = plaza.col - 3
  const start = plaza.row + 1
  const lookout: Point[] = []
  for (let row = start; row >= 6; row--) {
    const climbed = Math.max(0, Math.floor((start - row) / 3))
    const level = Math.min(SUMMIT, 1 + climbed)
    const steps = level < SUMMIT && (start - row) % 3 === 2
    const p = { col: lane, row }
    pin(p, level, steps ? 'stairs' : 'road')
    lookout.push(p)
    // Level ground beside the path, so nothing in front of it hides a climber.
    pin({ col: lane + 1, row }, level)
    pin({ col: lane - 1, row }, level)
  }
  const west = findPath(built, { col: lane, row: start }, { col: lane, row: plazaWest.row })
  for (const p of west) pin(p, 1, 'road')

  // A river leaves the highland and runs forward, then off the western side.
  const source = 8 + jitter(seed, 7) * 2
  const bend = market.row - 5
  let col = source
  for (let row = 3; row <= bend; row++) {
    if (random(seed + 50, row, 0) < 0.3) col += random(seed + 51, row, 0) < 0.5 ? -1 : 1
    col = Math.max(5, Math.min(lane - 4, col))
    const level = Math.max(1, SUMMIT - Math.floor((row - 3) / 5))
    for (let dc = -1; dc <= 2; dc++) {
      const p = { col: col + dc, row }
      if (!fixed.has(indexOf(p))) pin(p, level, dc === 0 || dc === 1 ? 'water' : undefined)
    }
  }
  for (let c = col; c >= 0; c--) {
    for (const row of [bend - 1, bend]) {
      const p = { col: c, row }
      if (!fixed.has(indexOf(p)) || kind[indexOf(p)] === undefined) pin(p, 1, 'water')
    }
  }

  // No hill may be a lone tile or a sliver. Trimming MUST come before fitting,
  // which would otherwise be left with drops of two levels.
  for (let level = SUMMIT; level > 1; level--) {
    trim(
      WORLD_TILES,
      (i) => !fixed.has(i) && (height[i] as number) >= level,
      (i) => {
        height[i] = level - 1
      },
    )
  }
  fitTerrain(height, fixed)

  // Ponds gather only on low ground.
  const pond = new Set<number>()
  for (let i = 0; i < height.length; i++) {
    const p = pointOf(i)
    if (!fixed.has(i) && height[i] === 1 && noise(seed + 25, p.col / 5, p.row / 5) < 0.3) pond.add(i)
  }
  trim(
    WORLD_TILES,
    (i) => pond.has(i),
    (i) => pond.delete(i),
  )
  for (const water of groups(WORLD_TILES, (i) => pond.has(i))) {
    if (water.length >= SMALLEST_POND) for (const i of water) kind[i] = 'water'
  }

  const heart = { col: park.col + 5, row: park.row + 5 }
  const tiles: Tile[] = height.map((level, i) => {
    const p = pointOf(i)
    if (!inside(p.col + 0.5, p.row + 0.5, SIZE, seed)) return { kind: 'void', level: 0 }
    const set = kind[i]
    if (set === 'water') return { kind: 'water', level: level - 0.5 }
    if (set) return { kind: set, level }
    const damp = noise(seed + 30, p.col / 7, p.row / 7)
    // Bare rock only in patches, or the summit reads as a pale slab.
    if (level >= SUMMIT && noise(seed + 35, p.col / 4, p.row / 4) > 0.55) return { kind: 'rock', level }
    if (Math.hypot(p.col - heart.col, p.row - heart.row) <= GROVE_REACH && damp < 0.45) return { kind: 'grove', level }
    return { kind: damp > 0.56 ? 'forest' : 'meadow', level }
  })

  // The outline can cut a river into scraps, which would read as puddles.
  for (const water of groups(WORLD_TILES, (i) => tiles[i]?.kind === 'water')) {
    if (water.length < SMALLEST_POND) {
      for (const i of water) tiles[i] = { kind: 'meadow', level: (tiles[i] as Tile).level + 0.5 }
    }
  }

  const route = [
    ...line({ col: market.col + 9, row: market.row + 4 }, { col: market.col + 11, row: market.row + 4 }),
    ...toPlaza,
    ...line({ col: plaza.col, row: plaza.row + 4 }, { col: plaza.col + 3, row: plaza.row + 4 }),
    ...line({ col: plaza.col + 3, row: plaza.row + 3 }, { col: plaza.col + 3, row: plaza.row }),
    ...toPark,
    foot,
    ...line({ col: park.col + 4, row: park.row + 10 }, { col: park.col + 4, row: park.row + 7 }),
  ]

  return { seed, tiles, origins, built, route, decorations: plant(seed, tiles, built, [...route, ...lookout]) }
}

/** Tiles in front of a path, each way, that stay clear of anything tall. */
export const VERGE = 2
export const TALL: ReadonlySet<Decoration> = new Set(['tree', 'pine', 'blossom'])

function plant(
  seed: number,
  tiles: readonly Tile[],
  built: ReadonlySet<number>,
  paths: readonly Point[],
): World['decorations'] {
  const trodden = new Set(paths.map(indexOf))
  const verge = new Set<number>()
  for (const p of paths) {
    for (let dc = 0; dc <= VERGE; dc++) {
      for (let dr = 0; dr <= VERGE; dr++) verge.add(indexOf({ col: p.col + dc, row: p.row + dr }))
    }
  }

  const decorations: World['decorations'] = []
  const planted = new Set<number>()
  tiles.forEach((tile, i) => {
    if (built.has(i) || trodden.has(i)) return
    const { col, row } = pointOf(i)
    // Thick in the middle of a wood, thin at its edges.
    const deep = beside(i).every((n) => tiles[n]?.kind === tile.kind)
    const kind = decorate(tile, random(seed + 40, col, row), random(seed + 41, col, row), deep)
    if (!kind) return
    // Trees MUST NOT stand on neighbouring tiles, or a wood reads as a wall.
    const crowded = (col > 0 && planted.has(i - 1)) || planted.has(i - WORLD_TILES)
    if (TALL.has(kind) && (verge.has(i) || crowded)) return
    if (TALL.has(kind)) planted.add(i)
    // Offsets MUST stay under half a tile: draw order relies on it.
    const dx = 2 + Math.floor(random(seed + 42, col, row) * 2)
    const dy = 2 + Math.floor(random(seed + 43, col, row) * 2)
    decorations.push({ kind, col, row, dx, dy })
  })
  return decorations
}

function decorate({ kind, level }: Tile, roll: number, pick: number, deep: boolean): Decoration | null {
  if (kind === 'forest') return roll < (deep ? 0.85 : 0.3) ? (level > 1 || pick < 0.5 ? 'pine' : 'tree') : null
  if (kind === 'grove') return roll < 0.28 ? 'blossom' : roll < 0.36 ? 'flowers' : null
  if (kind === 'meadow' && level >= 3) return roll < 0.18 ? 'pine' : roll < 0.26 ? 'rock' : null
  if (kind === 'meadow') return roll < 0.04 ? 'tree' : roll < 0.09 ? 'bush' : roll < 0.11 ? 'flowers' : null
  if (kind === 'rock') return roll < 0.14 ? 'rock' : roll < 0.24 ? 'pine' : null
  return null
}
