import { describe, expect, it } from 'vitest'
import { generateWorld, type Landmark, tileAt } from './generate'
import { LANDMARKS, obstacles } from './scene'
import { SPOTS } from './spots'
import { levelAt, type Point, walkGrid } from './walk'

const IDS = ['market', 'plaza', 'park'] as const

describe.each([1, 7, 23, 42])('walking on seed %i', (seed) => {
  const world = generateWorld(seed, LANDMARKS)
  const route = walkGrid(world, obstacles(world))
  const spot = (id: Landmark['id'], n: number): Point => {
    const [x, y] = SPOTS[id][n] as readonly [number, number]
    return { x: world.origins[id].col * 8 + x, y: world.origins[id].row * 8 + y }
  }
  const trips = IDS.flatMap((a) => IDS.map((b) => [a, b] as const)).flatMap(([a, b]) =>
    SPOTS[a].map((_, n) => ({ from: spot(a, n), to: spot(b, (n + 3) % SPOTS[b].length) })),
  )

  it('finds a way between every landmark', () => {
    expect(trips.filter(({ from, to }) => !route(from, to))).toEqual([])
  })

  it('stays dry and climbs only by stairs', () => {
    const wrong: Point[] = []
    for (const { from, to } of trips) {
      const points = route(from, to) ?? []
      for (const [i, end] of points.slice(1).entries()) {
        const start = points[i] as Point
        const steps = Math.max(Math.abs(end.x - start.x), Math.abs(end.y - start.y))
        let level = levelAt(world, start)
        for (let s = 1; s <= steps; s++) {
          const at = { x: start.x + ((end.x - start.x) * s) / steps, y: start.y + ((end.y - start.y) * s) / steps }
          const { kind } = tileAt(world, Math.floor(at.x / 8), Math.floor(at.y / 8))
          const next = levelAt(world, at)
          if (kind === 'water' || kind === 'void' || Math.abs(next - level) > 0.5) wrong.push(at)
          level = next
        }
      }
    }
    expect(wrong.slice(0, 5)).toEqual([])
  })
})
