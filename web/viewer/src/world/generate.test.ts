import { describe, expect, it } from 'vitest'
import { generateWorld, type Landmark, tileAt, WORLD_TILES } from './generate'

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
})
