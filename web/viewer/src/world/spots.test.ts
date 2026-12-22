import { describe, expect, it } from 'vitest'
import { PARK_PROPS, PARK_TERRAIN, PLAZA_PROPS, PLAZA_TERRAIN, type Placement } from '../art/landmarks'
import { ITEMS, MARKET_ORIGIN, AGENTS as SAMPLES, TERRAIN } from '../art/market'
import { renderModel } from '../art/solid'
import { SPOTS, type Spot, spotAt } from './spots'

/** Room a creature needs around its feet. */
const ROOM = 2
/** The most of a creature that scenery may hide. */
const HIDDEN = 0.15

interface Scenery {
  depth: number
  /** Covered pixels, relative to the landmark's ground at voxel (0, 0). */
  pixels: Set<string>
}

function scenery(depth: number, runs: readonly { x: number; y: number; w: number }[], dx: number, dy: number): Scenery {
  const pixels = new Set<string>()
  for (const run of runs) for (let i = 0; i < run.w; i++) pixels.add(`${run.x + dx + i},${run.y + dy}`)
  return { depth, pixels }
}

const props = (placements: readonly Placement[]) =>
  placements.map(([model, x, y, high = 1]) =>
    scenery(
      x + y + (model.from[0] + model.to[0] + model.from[1] + model.to[1]) / 2,
      renderModel(model),
      (x - y) * 2,
      x + y + (1 - high) * 8,
    ),
  )

const samples: ReadonlySet<string> = new Set(SAMPLES.map((sample) => sample.id))
const marketItems = ITEMS.filter((item) => !samples.has(item.id) && item.id !== 'smoke').map((item) =>
  scenery(item.depth, item.runs(0), -MARKET_ORIGIN.x, 8 - MARKET_ORIGIN.y),
)

/** The share of a creature's body that nearer scenery covers. */
function covered(things: readonly Scenery[], [x, y]: Spot): number {
  const nearer = things.filter((thing) => thing.depth > x + y - 1)
  let hidden = 0
  let total = 0
  for (let px = (x - y) * 2 - 8; px < (x - y) * 2 + 8; px++) {
    for (let py = x + y - 14; py < x + y; py++) {
      total++
      if (nearer.some((thing) => thing.pixels.has(`${px},${py}`))) hidden++
    }
  }
  return hidden / total
}

const crowded = (placements: readonly Placement[], [x, y]: Spot) =>
  placements.some(([{ from, to, at }, px, py]) => {
    for (let dx = Math.max(from[0], x - px - ROOM); dx < Math.min(to[0], x - px + ROOM + 1); dx++) {
      for (let dy = Math.max(from[1], y - py - ROOM); dy < Math.min(to[1], y - py + ROOM + 1); dy++) {
        for (let z = 0; z < 5; z++) if (at(dx, dy, z)) return true
      }
    }
    return false
  })

/** How far apart two spots are on screen, counting height twice as creatures are as tall as they are wide. */
const apart = ([ax, ay]: Spot, [bx, by]: Spot) => Math.hypot((ax - ay - bx + by) * 2, (ax + ay - bx - by) * 1.5)

describe.each([
  ['market', TERRAIN, [], marketItems],
  ['plaza', PLAZA_TERRAIN, PLAZA_PROPS, props(PLAZA_PROPS)],
  ['park', PARK_TERRAIN, PARK_PROPS, props(PARK_PROPS)],
] as const)('%s spots', (id, terrain, placements, things) => {
  const dry = ([x, y]: Spot) => (terrain[Math.floor(y / 8)]?.[Math.floor(x / 8)] ?? 'W') !== 'W'

  it('are on dry ground inside the landmark', () => {
    expect(SPOTS[id].filter((spot) => !dry(spot))).toEqual([])
  })

  it('are clear of props', () => {
    expect(SPOTS[id].filter((spot) => crowded(placements, spot))).toEqual([])
  })

  it('are in plain sight', () => {
    expect(SPOTS[id].filter((spot) => covered(things, spot) > HIDDEN)).toEqual([])
  })

  it('leave creatures apart', () => {
    expect(SPOTS[id].filter((a, i) => SPOTS[id].slice(i + 1).some((b) => apart(a, b) < 16))).toEqual([])
  })

  it('never stack two creatures on the same point', () => {
    const points = Array.from({ length: 30 }, (_, n) => spotAt(id, n).join())
    expect(new Set(points).size).toBe(points.length)
  })
})
