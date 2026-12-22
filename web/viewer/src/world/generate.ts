/**
 * Turns a seed and a set of hand-built landmarks into a tile map. No drawing
 * happens here, so the generator can move server-side unchanged in shape.
 */
import { noise, random } from './noise'

export const WORLD_TILES = 40
/** How far blossom reaches from the middle of the park, in tiles. */
export const GROVE_REACH = 10

export type Kind =
  'void' | 'water' | 'shore' | 'meadow' | 'forest' | 'grove' | 'hill' | 'peak' | 'cobble' | 'road' | 'bridge'

export interface Tile {
  kind: Kind
  /** 0 is water level, 1 ordinary land. */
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

export type Decoration = 'tree' | 'pine' | 'blossom' | 'bush' | 'rock' | 'flowers'

/** Tiles in front of the route, each way, that stay clear of anything tall. */
export const VERGE = 2
export const TALL: ReadonlySet<Decoration> = new Set(['tree', 'pine', 'blossom'])

export interface World {
  seed: number
  tiles: Tile[]
  /** Top-left tile of each landmark. */
  origins: Record<Landmark['id'], Point>
  decorations: { kind: Decoration; col: number; row: number; dx: number; dy: number }[]
  /** Tiles walked from the market to the park, in order. */
  route: Point[]
}

export const tileAt = (world: Pick<World, 'tiles'>, col: number, row: number): Tile =>
  col >= 0 && row >= 0 && col < WORLD_TILES && row < WORLD_TILES
    ? (world.tiles[row * WORLD_TILES + col] as Tile)
    : { kind: 'void', level: 0 }

/** Jitter of one tile either way. Larger values would let landmarks collide. */
const jitter = (seed: number, n: number) => Math.floor(random(seed, n, 99) * 3) - 1

function natural(seed: number, col: number, row: number): Tile {
  const middle = (WORLD_TILES - 1) / 2
  const edge = Math.hypot(col - middle, row - middle) / (WORLD_TILES / 2)
  if (edge + (noise(seed + 10, col / 5, row / 5) - 0.5) * 0.7 > 1.02) return { kind: 'void', level: 0 }

  const height = noise(seed + 20, col / 9, row / 9)
  const damp = noise(seed + 30, col / 7, row / 7)
  if (height < 0.33) return { kind: 'water', level: 0 }
  if (height > 0.71) return { kind: 'peak', level: 5 }
  if (height > 0.61) return { kind: 'hill', level: 3 }
  if (damp > 0.57) return { kind: 'forest', level: 1 }
  if (damp < 0.36) return { kind: 'grove', level: 1 }
  return { kind: 'meadow', level: 1 }
}

const CODES: Record<string, Tile> = {
  G: { kind: 'meadow', level: 1 },
  C: { kind: 'cobble', level: 1 },
  P: { kind: 'road', level: 1 },
  W: { kind: 'water', level: 0 },
}

/** Cheapest path between two tiles, so roads prefer flat, dry ground. */
function findPath(tiles: Tile[], blocked: Set<number>, from: Point, to: Point): Point[] {
  const key = ({ col, row }: Point) => row * WORLD_TILES + col
  const cost = new Map([[key(from), 0]])
  const came = new Map<number, Point>()
  const open: Point[] = [from]
  const guess = (p: Point) => Math.abs(p.col - to.col) + Math.abs(p.row - to.row)

  while (open.length > 0) {
    open.sort((a, b) => (cost.get(key(b)) ?? 0) + guess(b) - ((cost.get(key(a)) ?? 0) + guess(a)))
    const here = open.pop() as Point
    if (here.col === to.col && here.row === to.row) break
    for (const [dc, dr] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const next = { col: here.col + dc, row: here.row + dr }
      if (next.col < 0 || next.row < 0 || next.col >= WORLD_TILES || next.row >= WORLD_TILES) continue
      const tile = tiles[key(next)] as Tile
      if (blocked.has(key(next))) continue
      const step =
        tile.kind === 'road' ? 0.5 : tile.kind === 'water' ? 6 : tile.kind === 'void' ? 14 : tile.level > 1 ? 8 : 1
      const total = (cost.get(key(here)) ?? 0) + step
      if (total < (cost.get(key(next)) ?? Number.POSITIVE_INFINITY)) {
        cost.set(key(next), total)
        came.set(key(next), here)
        open.push(next)
      }
    }
  }

  const path = [to]
  let at = came.get(key(to))
  while (at) {
    path.unshift(at)
    at = came.get(key(at))
  }
  return path
}

/** A straight run of tiles, both ends included. */
function line(from: Point, to: Point): Point[] {
  const length = Math.max(Math.abs(to.col - from.col), Math.abs(to.row - from.row))
  return Array.from({ length: length + 1 }, (_, i) => ({
    col: from.col + Math.sign(to.col - from.col) * i,
    row: from.row + Math.sign(to.row - from.row) * i,
  }))
}

export function generateWorld(seed: number, landmarks: readonly Landmark[]): World {
  const tiles = Array.from({ length: WORLD_TILES ** 2 }, (_, i) =>
    natural(seed, i % WORLD_TILES, Math.floor(i / WORLD_TILES)),
  )
  const set = (col: number, row: number, tile: Tile) => {
    if (col >= 0 && row >= 0 && col < WORLD_TILES && row < WORLD_TILES) tiles[row * WORLD_TILES + col] = tile
  }
  const origins = {
    market: { col: 5 + jitter(seed, 1), row: 24 + jitter(seed, 2) },
    plaza: { col: 20 + jitter(seed, 3), row: 17 + jitter(seed, 4) },
    park: { col: 26 + jitter(seed, 5), row: 3 + jitter(seed, 6) },
  }

  // Level a margin around each landmark, then stamp it.
  const built = new Set<number>()
  for (const { id, terrain } of landmarks) {
    const at = origins[id]
    const width = terrain[0]?.length ?? 0
    for (let row = -2; row < terrain.length + 2; row++) {
      for (let col = -2; col < width + 2; col++) set(at.col + col, at.row + row, { kind: 'meadow', level: 1 })
    }
  }
  for (const { id, terrain } of landmarks) {
    const at = origins[id]
    terrain.forEach((codes, row) => {
      ;[...codes].forEach((code, col) => {
        set(at.col + col, at.row + row, CODES[code] ?? { kind: 'meadow', level: 1 })
        built.add((at.row + row) * WORLD_TILES + at.col + col)
      })
    })
  }

  // The harbour opens to the edge of the island.
  const { market, plaza, park } = origins
  for (let row = market.row + 11; row < WORLD_TILES; row++) {
    for (let col = market.col; col < market.col + 8; col++) {
      if (tileAt({ tiles }, col, row).kind !== 'void') set(col, row, { kind: 'water', level: 0 })
    }
  }

  const marketExit = { col: market.col + 12, row: market.row + 4 }
  const plazaWest = { col: plaza.col - 1, row: plaza.row + 4 }
  const plazaNorth = { col: plaza.col + 3, row: plaza.row - 1 }
  const parkExit = { col: park.col + 4, row: park.row + 11 }
  const toPlaza = findPath(tiles, built, marketExit, plazaWest)
  const toPark = findPath(tiles, built, plazaNorth, parkExit)
  for (const { col, row } of [...toPlaza, ...toPark]) {
    const { kind } = tileAt({ tiles }, col, row)
    set(col, row, { kind: kind === 'water' || kind === 'void' ? 'bridge' : 'road', level: 1 })
  }

  // Keep the park's blossom special to the park.
  const heart = { col: park.col + 5, row: park.row + 5 }
  tiles.forEach((tile, i) => {
    const away = Math.hypot((i % WORLD_TILES) - heart.col, Math.floor(i / WORLD_TILES) - heart.row)
    if (tile.kind === 'grove' && away > GROVE_REACH) tiles[i] = { kind: 'meadow', level: 1 }
  })

  // Tall ground close to a landmark would hide it.
  for (const { id, terrain } of landmarks) {
    const at = origins[id]
    for (let row = -5; row < terrain.length + 5; row++) {
      for (let col = -5; col < (terrain[0]?.length ?? 0) + 5; col++) {
        const tile = tileAt({ tiles }, at.col + col, at.row + row)
        if (tile.level > 3) set(at.col + col, at.row + row, { kind: 'hill', level: 3 })
      }
    }
  }

  const route = [
    ...line({ col: market.col + 9, row: market.row + 4 }, { col: market.col + 11, row: market.row + 4 }),
    ...toPlaza,
    ...line({ col: plaza.col, row: plaza.row + 4 }, { col: plaza.col + 3, row: plaza.row + 4 }),
    ...line({ col: plaza.col + 3, row: plaza.row + 3 }, { col: plaza.col + 3, row: plaza.row }),
    ...toPark,
    ...line({ col: park.col + 4, row: park.row + 10 }, { col: park.col + 4, row: park.row + 7 }),
  ]

  // Whatever stands just in front of the route would hide the creatures on it.
  const onRoute = new Set(route.map((p) => p.row * WORLD_TILES + p.col))
  const verge = new Set<number>()
  for (const p of route) {
    for (let dc = 0; dc <= VERGE; dc++) {
      for (let dr = 0; dr <= VERGE; dr++) {
        const col = p.col + dc
        const row = p.row + dr
        if (col >= WORLD_TILES || row >= WORLD_TILES) continue
        verge.add(row * WORLD_TILES + col)
        if (tileAt({ tiles }, col, row).level > 1) set(col, row, { kind: 'meadow', level: 1 })
      }
    }
  }

  const decorations: World['decorations'] = []
  for (let row = 0; row < WORLD_TILES; row++) {
    for (let col = 0; col < WORLD_TILES; col++) {
      const i = row * WORLD_TILES + col
      if (built.has(i) || onRoute.has(i)) continue
      const roll = random(seed + 40, col, row)
      const pick = random(seed + 41, col, row)
      const kind = decorate((tiles[i] as Tile).kind, roll, pick)
      if (!kind || (verge.has(i) && TALL.has(kind))) continue
      const dx = 2 + Math.floor(random(seed + 42, col, row) * 4)
      const dy = 2 + Math.floor(random(seed + 43, col, row) * 4)
      decorations.push({ kind, col, row, dx, dy })
    }
  }

  return { seed, tiles, origins, decorations, route }
}

function decorate(kind: Kind, roll: number, pick: number): Decoration | null {
  if (kind === 'forest') return roll < 0.6 ? (pick < 0.6 ? 'pine' : 'tree') : null
  if (kind === 'grove') return roll < 0.28 ? 'blossom' : roll < 0.36 ? 'flowers' : null
  if (kind === 'meadow') return roll < 0.03 ? 'tree' : roll < 0.07 ? 'bush' : roll < 0.09 ? 'flowers' : null
  if (kind === 'hill') return roll < 0.2 ? 'pine' : roll < 0.32 ? 'rock' : null
  if (kind === 'peak') return roll < 0.22 ? 'rock' : null
  return null
}
