import { describe, expect, it } from 'vitest'
import {
  generateWorld,
  LANDMARK_LEVEL,
  type Landmark,
  SMALLEST_POND,
  TALL,
  tileAt,
  VERGE,
  WORLD_TILES,
  type World,
} from './generate'
import { groups } from './smooth'

const plot = (width: number, height: number) => Array.from({ length: height }, () => 'G'.repeat(width))
const LANDMARKS: readonly Landmark[] = [
  { id: 'market', terrain: plot(12, 11) },
  { id: 'plaza', terrain: plot(8, 8) },
  { id: 'park', terrain: plot(11, 11) },
]
const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1)
const worlds: World[] = SEEDS.map((seed) => generateWorld(seed, LANDMARKS))
/** Fails with the seeds that broke the rule. */
const every = (check: (world: World) => unknown[]) =>
  expect([...new Set(worlds.flatMap((world) => check(world).map(() => world.seed)))]).toEqual([])

describe('generateWorld', () => {
  it('gives the same world for the same seed, and another for another', () => {
    expect(generateWorld(3, LANDMARKS)).toEqual(generateWorld(3, LANDMARKS))
    expect(generateWorld(3, LANDMARKS).tiles).not.toEqual(generateWorld(4, LANDMARKS).tiles)
  })

  it('keeps every landmark flat, whole and on the island', () => {
    every((world) =>
      LANDMARKS.flatMap(({ id, terrain }) =>
        terrain.flatMap((text, row) =>
          [...text].filter((_, col) => {
            const tile = tileAt(world, world.origins[id].col + col, world.origins[id].row + row)
            return tile.kind === 'void' || tile.level !== LANDMARK_LEVEL[id]
          }),
        ),
      ),
    )
  })

  it('walks from the market to the park, climbing only by stairs', () => {
    every((world) =>
      world.route.filter((here, i) => {
        const tile = tileAt(world, here.col, here.row)
        if (tile.kind === 'void' || tile.kind === 'water') return true
        const last = world.route[i - 1]
        if (!last) return false
        if (Math.abs(here.col - last.col) + Math.abs(here.row - last.row) > 1) return true
        const from = tileAt(world, last.col, last.row)
        if (tile.level === from.level) return false
        return !(from.kind === 'stairs' && here.row === last.row - 1 && tile.level === from.level + 1)
      }),
    )
  })

  it('puts a step up behind every flight of stairs', () => {
    every((world) =>
      world.tiles.filter((tile, i) => {
        if (tile.kind !== 'stairs') return false
        return world.tiles[i - WORLD_TILES]?.level !== tile.level + 1
      }),
    )
  })

  it('never drops more than a level and a half between neighbours', () => {
    every((world) =>
      world.tiles.filter((tile, i) => {
        const right = i % WORLD_TILES < WORLD_TILES - 1 ? world.tiles[i + 1] : undefined
        return [right, world.tiles[i + WORLD_TILES]].some(
          (other) => other && tile.kind !== 'void' && other.kind !== 'void' && Math.abs(tile.level - other.level) > 1.5,
        )
      }),
    )
  })

  it('rises to a highland at the back', () => {
    every((world) => (world.tiles.filter((t) => t.level >= 3).length > 20 ? [] : [world]))
  })

  it('has no puddles', () => {
    every((world) =>
      groups(WORLD_TILES, (i) => world.tiles[i]?.kind === 'water').filter((pond) => pond.length < SMALLEST_POND),
    )
  })

  it('puts nothing tall just in front of the route', () => {
    every((world) =>
      world.decorations.filter(
        (d) =>
          TALL.has(d.kind) &&
          world.route.some(
            (p) => d.col - p.col >= 0 && d.col - p.col <= VERGE && d.row - p.row >= 0 && d.row - p.row <= VERGE,
          ),
      ),
    )
  })
})
