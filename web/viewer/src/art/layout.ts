/** Static mockup of the whole world: three floating islands joined by bridges. */
import { lookFor } from './creature'
import { CREATURE_BOX, creatureRuns } from './drawCreature'
import { textRuns } from './font'
import { groundRuns, ITEMS, lightPool, MARKET_ORIGIN, TERRAIN, terrainRuns } from './market'
import { BENCH, FLOWER_BED, LAMP_POST, SIGNPOST, TREE_MODEL } from './marketModels'
import { ELEVATION, type Run } from './pixels'
import { type Model, renderModel } from './solid'
import { ARCH, BLOSSOM_TREE, BRIDGE_WIDTH, bridge, PAGODA, TORII } from './worldModels'

export const WORLD_SIZE = { width: 880, height: 400 } as const

/** Screen position of the world's voxel (0, 0) at water level. */
const ORIGIN = { x: 188, y: 85 }

const point = (x: number, y: number, level = 1) => ({
  x: ORIGIN.x + (x - y) * 2,
  y: ORIGIN.y + x + y - level * ELEVATION,
})

const move = (runs: readonly Run[], by: { x: number; y: number }) =>
  runs.map((run) => ({ ...run, x: run.x + by.x, y: run.y + by.y }))

interface Island {
  /** Voxel position of tile (0, 0). */
  at: readonly [number, number]
  terrain: readonly string[]
}

export const PLAZA: Island = {
  at: [136, 0],
  terrain: ['GGGPGGGG', 'GCCPCCGG', 'GCCCCCCG', 'CCCCCCCG', 'PPCCCCCG', 'GCCCCCCG', 'GGCCCCGG', 'GGGGGGGG'],
}

export const PARK: Island = {
  at: [128, -128],
  terrain: [
    'GGGGGGGGGGG',
    'GGGGWWWWGGG',
    'GGGWWWWWWGG',
    'GGGWWWGGWGG',
    'GGGWWWGGWGG',
    'GGGWWWWWWGG',
    'GGGGWWWWGGG',
    'GGGGPGGGGGG',
    'GGGGPGGGGGG',
    'GGGPPGGGGGG',
    'GGGGPGGGGGG',
  ],
}

const MARKET: Island = { at: [0, 0], terrain: TERRAIN }

const BRIDGES = [
  { from: [96, 32], length: 40, axis: 'x' },
  { from: [160, -40], length: 40, axis: 'y' },
] as const

/** Whether a creature can stand at a voxel position. */
export function isGround(x: number, y: number): boolean {
  const onIsland = [MARKET, PLAZA, PARK].some(({ at, terrain }) => {
    const code = terrain[Math.floor((y - at[1]) / 8)]?.[Math.floor((x - at[0]) / 8)]
    return code !== undefined && code !== 'W'
  })
  return (
    onIsland ||
    BRIDGES.some(({ from, length, axis }) => {
      const [along, across] = axis === 'x' ? [x - from[0], y - from[1]] : [y - from[1], x - from[0]]
      return along >= 0 && along <= length && across >= 0 && across < BRIDGE_WIDTH
    })
  )
}

const place = (model: Model, x: number, y: number, level = 1) => move(renderModel(model), point(x, y, level))

export type Placement = readonly [Model, number, number, number?]

/** Props of one island, in island voxels, sorted far to near. */
function furnish({ at }: Island, placements: readonly Placement[]): Run[] {
  return [...placements]
    .sort(([, ax, ay], [, bx, by]) => ax + ay - (bx + by))
    .flatMap(([model, x, y, level]) => place(model, at[0] + x, at[1] + y, level))
}

const PLAZA_LAMPS = [
  [10, 14],
  [50, 14],
  [10, 50],
  [50, 50],
] as const

export const PLAZA_PROPS: readonly Placement[] = [
  [SIGNPOST, 40, 42],
  [TREE_MODEL, 56, 8],
  [TREE_MODEL, 6, 60],
  [TREE_MODEL, 58, 58],
  [TREE_MODEL, 6, 8],
  [BENCH, 14, 44],
  [FLOWER_BED, 44, 52],
  [FLOWER_BED, 46, 8],
  ...PLAZA_LAMPS.map(([x, y]): Placement => [LAMP_POST, x, y]),
]

export const PARK_PROPS: readonly Placement[] = [
  [PAGODA, 49, 25],
  [ARCH, 22, 28, 0],
  [TORII, 28, 68],
  [BLOSSOM_TREE, 10, 14],
  [BLOSSOM_TREE, 12, 42],
  [BLOSSOM_TREE, 16, 68],
  [BLOSSOM_TREE, 70, 8],
  [BLOSSOM_TREE, 78, 36],
  [BLOSSOM_TREE, 68, 64],
  [BLOSSOM_TREE, 56, 76],
  [LAMP_POST, 26, 78],
  [LAMP_POST, 44, 58],
  [FLOWER_BED, 48, 60],
]

function sky(): Run[] {
  const runs: Run[] = []
  for (const [x, y, w] of [
    [40, 36, 52],
    [300, 20, 40],
    [330, 104, 66],
    [806, 30, 50],
    [96, 352, 60],
    [250, 330, 36],
    [640, 318, 70],
    [790, 376, 44],
  ] as const) {
    for (let row = -3; row < 5; row++) {
      runs.push({ x: row < 0 ? x + 8 : x, y: y + row, w: row < 0 ? w - 20 : w, slot: 'cloud' })
    }
  }
  return runs
}

const LABELS = [
  ['marketplace', 60, 300],
  ['central plaza', 452, 384],
  ['park', 716, 280],
] as const

/** Everything that stays still, far to near. Walkers go on top, then the near rails. */
export function sceneryRuns(mode: 'day' | 'night'): Run[] {
  const market = { x: ORIGIN.x - MARKET_ORIGIN.x, y: ORIGIN.y - MARKET_ORIGIN.y }
  const onPark = (x: number, y: number, level: number) => point(PARK.at[0] + x, PARK.at[1] + y, level)
  const onPlaza = (x: number, y: number, level: number) => point(PLAZA.at[0] + x, PLAZA.at[1] + y, level)
  const pools =
    mode === 'night' ? PLAZA_LAMPS.flatMap(([x, y]) => lightPool(onPlaza(x, y, 1).x, onPlaza(x, y, 1).y)) : []
  return [
    sky(),
    terrainRuns(PARK.terrain, onPark),
    furnish(PARK, PARK_PROPS),
    move(groundRuns(mode), market),
    ...ITEMS.filter((item) => !item.animated).map((item) => move(item.runs(0), market)),
    ...BRIDGES.map(({ from, length, axis }) => place(bridge(length, axis, 'deck'), from[0], from[1], 0)),
    terrainRuns(PLAZA.terrain, onPlaza),
    pools,
    furnish(PLAZA, PLAZA_PROPS),
  ].flat()
}

export const railRuns: Run[] = BRIDGES.flatMap(({ from, length, axis }) =>
  place(bridge(length, axis, 'rail'), from[0], from[1], 0),
)

export const labelRuns = (mode: 'day' | 'night'): Run[] =>
  LABELS.flatMap(([text, x, y]) => textRuns(text, x, y, mode === 'day' ? 'ink' : 'cream'))

/** Market to park through the plaza, in voxels. */
export const ROUTE = [
  [92, 36],
  [164, 36],
  [164, -68],
] as const

const LEGS = ROUTE.slice(1).map((to, i) => {
  const from = ROUTE[i] ?? to
  return { from, to, length: Math.abs(to[0] - from[0]) + Math.abs(to[1] - from[1]) }
})
export const ROUTE_LENGTH = LEGS.reduce((sum, leg) => sum + leg.length, 0)

/** The point `distance` voxels along the route, walking there and back. */
export function routePoint(distance: number): { x: number; y: number } {
  const lap = distance % (ROUTE_LENGTH * 2)
  let left = lap > ROUTE_LENGTH ? ROUTE_LENGTH * 2 - lap : lap
  for (const { from, to, length } of LEGS) {
    if (left <= length) {
      return { x: from[0] + ((to[0] - from[0]) * left) / length, y: from[1] + ((to[1] - from[1]) * left) / length }
    }
    left -= length
  }
  const [x, y] = ROUTE[0]
  return { x, y }
}

const WALKERS = [
  { id: 'trader', model: 'openai/gpt-4o', start: 24 },
  { id: 'innkeeper', model: 'anthropic/claude', start: 92 },
] as const

/** Creatures crossing the bridges. `step` is one voxel of travel. */
export function walkerRuns(step: number): Run[] {
  return WALKERS.flatMap(({ id, model, start }) => {
    const { x, y } = routePoint(start + step)
    const foot = point(Math.round(x), Math.round(y))
    const hop = Math.floor(step / 3) % 8
    return creatureRuns(lookFor(model, id), foot.x - CREATURE_BOX.width / 2, foot.y - 22, hop)
  })
}
