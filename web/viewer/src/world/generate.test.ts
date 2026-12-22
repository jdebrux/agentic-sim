import { describe, expect, it } from 'vitest'
import {
  GROVE_REACH,
  generateWorld,
  type Landmark,
  SMALLEST_HILL,
  SMALLEST_POND,
  TALL,
  tileAt,
  VERGE,
  WORLD_TILES,
  type World,
} from './generate'
import { groups, isThick } from './smooth'

const plot = (width: number, height: number) => Array.from({ length: height }, () => 'G'.repeat(width))
const LANDMARKS: readonly Landmark[] = [
  { id: 'market', terrain: plot(12, 11) },
  { id: 'plaza', terrain: plot(8, 8) },
  { id: 'park', terrain: plot(11, 11) },
]
const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1)

describe('generateWorld', () => {
  it('gives the same world for the same seed, and another for another', () => {
    expect(generateWorld(3, LANDMARKS)).toEqual(generateWorld(3, LANDMARKS))
    expect(generateWorld(3, LANDMARKS).tiles).not.toEqual(generateWorld(4, LANDMARKS).tiles)
  })

  it('always joins the market to the park over walkable tiles', () => {
    const broken = SEEDS.filter((seed) => {
      const world = generateWorld(seed, LANDMARKS)
      return world.route.some((here, i) => {
        const { kind, level } = tileAt(world, here.col, here.row)
        const last = world.route[i - 1]
        const jump = last ? Math.abs(here.col - last.col) + Math.abs(here.row - last.row) > 1 : false
        return jump || level !== 1 || kind === 'void' || kind === 'water'
      })
    })
    expect(broken).toEqual([])
  })

  it('keeps landmarks on the map and apart', () => {
    for (const seed of SEEDS) {
      const { origins } = generateWorld(seed, LANDMARKS)
      const boxes = LANDMARKS.map(({ id, terrain }) => ({
        ...origins[id],
        width: terrain[0]?.length ?? 0,
        height: terrain.length,
      }))
      for (const [i, a] of boxes.entries()) {
        expect(a.col >= 0 && a.row >= 0 && a.col + a.width <= WORLD_TILES && a.row + a.height <= WORLD_TILES).toBe(true)
        for (const b of boxes.slice(i + 1)) {
          const apart =
            a.col + a.width <= b.col ||
            b.col + b.width <= a.col ||
            a.row + a.height <= b.row ||
            b.row + b.height <= a.row
          expect(apart).toBe(true)
        }
      }
    }
  })

  it('keeps blossom near the park', () => {
    for (const seed of SEEDS) {
      const world = generateWorld(seed, LANDMARKS)
      const { park } = world.origins
      const strays = world.tiles.filter(
        (tile, i) =>
          tile.kind === 'grove' &&
          Math.hypot((i % WORLD_TILES) - park.col - 5, Math.floor(i / WORLD_TILES) - park.row - 5) > GROVE_REACH,
      )
      expect(strays).toEqual([])
    }
  })

  it('puts nothing tall just in front of the route', () => {
    for (const seed of SEEDS) {
      const world = generateWorld(seed, LANDMARKS)
      const hides = (col: number, row: number) =>
        world.route.some((p) => col - p.col >= 0 && col - p.col <= VERGE && row - p.row >= 0 && row - p.row <= VERGE)
      expect(world.decorations.filter((d) => TALL.has(d.kind) && hides(d.col, d.row))).toEqual([])
      expect(world.route.filter((p) => tileAt(world, p.col + 1, p.row + 1).level > 1)).toEqual([])
    }
  })
})

describe('terrain clean-up', () => {
  const worlds: World[] = SEEDS.map((seed) => generateWorld(seed, LANDMARKS))
  const every = (check: (world: World) => unknown[]) =>
    expect(worlds.flatMap((world) => check(world).map(() => world.seed))).toEqual([])

  it('leaves one landmass, with no spurs or loose pillars', () => {
    every((world) => {
      const land = (i: number) => world.tiles[i]?.kind !== 'void'
      const thin = world.tiles.map((_, i) => i).filter((i) => land(i) && !isThick(WORLD_TILES, i, land))
      return [...groups(WORLD_TILES, land).slice(1), ...thin]
    })
  })

  it('has no puddles', () => {
    every((world) =>
      groups(WORLD_TILES, (i) => ['water', 'bridge'].includes(world.tiles[i]?.kind ?? '')).filter(
        (pond) => pond.length < SMALLEST_POND,
      ),
    )
  })

  it('has no tiny hills', () => {
    every((world) =>
      [2, 3, 4].flatMap((level) =>
        groups(WORLD_TILES, (i) => (world.tiles[i]?.level ?? 0) >= level).filter((hill) => hill.length < SMALLEST_HILL),
      ),
    )
  })

  it('climbs one level at a time', () => {
    every((world) =>
      world.tiles.filter((tile, i) => {
        const right = i % WORLD_TILES < WORLD_TILES - 1 ? world.tiles[i + 1] : undefined
        return [right, world.tiles[i + WORLD_TILES]].some(
          (other) => other && tile.level > 0 && other.level > 0 && Math.abs(tile.level - other.level) > 1,
        )
      }),
    )
  })

  it('leaves no slivers of land standing in water', () => {
    every((world) => {
      const dry = (i: number) => !['void', 'water', 'bridge', 'road'].includes(world.tiles[i]?.kind ?? 'void')
      const solid = (i: number) => dry(i) || world.tiles[i]?.kind === 'road'
      return world.tiles.map((_, i) => i).filter((i) => dry(i) && !isThick(WORLD_TILES, i, solid))
    })
  })
})
