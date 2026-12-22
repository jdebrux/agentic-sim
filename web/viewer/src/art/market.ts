/** Static mockup of the market square: what goes where, in paint order. */
import { lookFor } from './creature'
import { CREATURE_BOX, creatureRuns } from './drawCreature'
import { INN } from './inn'
import { BARREL, BOAT, CRATE, FOUNTAIN, SHOP, stall, TREE_MODEL } from './marketModels'
import { blockRuns, ELEVATION, MATERIALS, type Material, mapRuns, type Run, TILE_H, TILE_W } from './pixels'
import { type Model, renderModel } from './solid'
import { LANTERN } from './sprites'

export const MARKET_SIZE = { width: 480, height: 270 } as const

/** G grass, C cobble, P path, D dock, W water. Rows run down-left, columns down-right. */
const TERRAIN = [
  'GGCCCCCCCGGG',
  'GCCCCCCCCCGG',
  'GCCCCCCCCCCG',
  'CCCCCCCCCCCP',
  'GCCCCCCCCPPP',
  'GCCCCCCCCCCP',
  'GGCCCCCCCCGG',
  'CCCCCCCCCGGG',
  'WWWDCCCCGGGG',
  'WWWDWWWGGGGG',
  'WWWDWWWWWGGG',
]

const BY_CODE: Record<string, Material> = {
  G: MATERIALS.grass,
  C: MATERIALS.cobble,
  P: MATERIALS.path,
  D: MATERIALS.deck,
  W: MATERIALS.water,
}

/** Top vertex of tile (0, 0) at water level. */
const ORIGIN = { x: 232, y: 62 }
const CLIFF = 14

/** Screen position of a point in voxels; `level` 1 is land, 0 is water. */
const point = (x: number, y: number, level = 1) => ({
  x: ORIGIN.x + (x - y) * 2,
  y: ORIGIN.y + x + y - level * ELEVATION,
})

const move = (runs: readonly Run[], by: { x: number; y: number }) =>
  runs.map((run) => ({ ...run, x: run.x + by.x, y: run.y + by.y }))

function terrainRuns(): Run[] {
  const cells = TERRAIN.flatMap((line, row) => [...line].map((code, col) => ({ code, col, row })))
  cells.sort((a, b) => a.col + a.row - (b.col + b.row))
  return cells.flatMap(({ code, col, row }) => {
    const level = code === 'W' ? 0 : 1
    const top = point(col * 8, row * 8, level)
    const x = top.x - TILE_W / 2
    const runs = blockRuns(BY_CODE[code] ?? MATERIALS.water, x, top.y, CLIFF + level * ELEVATION)
    // Water spills over the island's front edge.
    if (code === 'W' && row === TERRAIN.length - 1 && col % 3 !== 2) {
      for (const dx of [3, 4, 9]) {
        const edge = top.y + TILE_H / 2 + Math.floor(dx / 2)
        for (let d = 1; d < CLIFF + 6; d++) runs.push({ x: x + dx, y: edge + d, w: 1, slot: 'waterLit' })
      }
    }
    return runs
  })
}

/** A dithered pool of lantern light: whole pixels in a palette colour, never alpha. */
function lightPool(cx: number, cy: number): Run[] {
  const runs: Run[] = []
  for (let dy = -6; dy <= 6; dy++) {
    for (let dx = -13; dx <= 13; dx++) {
      if ((dx / 13) ** 2 + (dy / 6) ** 2 <= 1 && (cx + dx + cy + dy) % 2 === 0) {
        runs.push({ x: cx + dx, y: cy + dy, w: 1, slot: 'gold' })
      }
    }
  }
  return runs
}

const LAMPS = [
  [34, 24],
  [56, 30],
  [14, 58],
  [66, 58],
  [30, 66],
] as const

export interface Item {
  id: string
  /** Larger is nearer the viewer. */
  depth: number
  animated: boolean
  runs: (frame: number) => Run[]
}

function prop(id: string, model: Model, x: number, y: number, size: readonly [number, number], level = 1): Item {
  let cached: Run[] | undefined
  return {
    id,
    depth: x + size[0] / 2 + y + size[1] / 2,
    animated: false,
    runs: () => (cached ??= move(renderModel(model), point(x, y, level))),
  }
}

export const AGENTS = [
  { id: 'innkeeper', model: 'anthropic/claude', x: 22, y: 30 },
  { id: 'trader', model: 'openai/gpt-4o', x: 24, y: 52 },
  { id: 'wisher', model: 'gemini/gemini-pro', x: 54, y: 46 },
  { id: 'shopper', model: 'mistral/large', x: 56, y: 30 },
  { id: 'sailor', model: 'deepseek/chat', x: 28, y: 76 },
  { id: 'friend', model: 'meta/llama', x: 58, y: 62 },
  { id: 'visitor', model: 'qwen/qwen2', x: 44, y: 56 },
  { id: 'go-agent-a', model: null, x: 44, y: 22 },
] as const

const agent = ({ id, model, x, y }: (typeof AGENTS)[number], i: number): Item => ({
  id,
  depth: x + y,
  animated: true,
  runs: (frame) => {
    const foot = point(x, y)
    return creatureRuns(lookFor(model, id), foot.x - CREATURE_BOX.width / 2, foot.y - 22, frame + i * 3)
  },
})

/** Chimney smoke drifting off the inn. */
const smoke: Item = {
  id: 'smoke',
  depth: 1000,
  animated: false,
  runs: () => {
    const chimney = point(26.5, 10.5)
    return [
      [0, -72, 6],
      [3, -79, 8],
      [2, -86, 10],
    ].flatMap(([dx = 0, dy = 0, w = 0]) => [
      { x: Math.round(chimney.x + dx - w / 2) + 1, y: chimney.y + dy - 1, w: w - 2, slot: 'cloud' as const },
      { x: Math.round(chimney.x + dx - w / 2), y: chimney.y + dy, w, slot: 'cloud' as const },
      { x: Math.round(chimney.x + dx - w / 2) + 1, y: chimney.y + dy + 1, w: w - 2, slot: 'cloud' as const },
    ])
  },
}

/** Sky details and ground, painted before everything else. */
export function backgroundRuns(mode: 'day' | 'night'): Run[] {
  let runs: Run[] = []
  for (const [x, y, w] of [
    [26, 52, 46],
    [388, 40, 62],
    [34, 214, 38],
    [424, 226, 34],
  ] as const) {
    for (let row = -3; row < 5; row++) {
      runs.push({ x: row < 0 ? x + 8 : x, y: y + row, w: row < 0 ? w - 20 : w, slot: 'cloud' })
    }
  }
  runs = runs.concat(terrainRuns())
  if (mode === 'night') {
    for (const [x, y] of LAMPS) runs.push(...lightPool(point(x, y).x, point(x, y).y))
  }
  return runs
}

const lamp = ([x, y]: readonly [number, number], i: number): Item => ({
  id: `lamp-${i}`,
  depth: x + y,
  animated: false,
  runs: () => mapRuns(LANTERN, point(x, y).x - 2, point(x, y).y - 10),
})

/** Everything standing on the ground, far to near. */
export const ITEMS: readonly Item[] = [
  prop('inn', INN, 8, 6, [24, 16]),
  prop('shop', SHOP, 56, 8, [16, 14]),
  prop('fountain', FOUNTAIN, 34, 32, [15, 15]),
  prop('stall-red', stall('red'), 10, 38, [12, 8]),
  prop('stall-blue', stall('blue'), 70, 48, [12, 8]),
  prop('tree-1', TREE_MODEL, 84, 8, [0, 0]),
  prop('tree-2', TREE_MODEL, 92, 44, [0, 0]),
  prop('tree-3', TREE_MODEL, 78, 84, [0, 0]),
  prop('tree-4', TREE_MODEL, 3, 52, [0, 0]),
  prop('barrel-1', BARREL, 18, 57, [5, 5]),
  prop('barrel-2', BARREL, 12, 55, [5, 5]),
  prop('crate-1', CRATE, 34, 58, [5, 5]),
  prop('boat', BOAT, 36, 70, [9, 19], 0),
  ...LAMPS.map(lamp),
  ...AGENTS.map(agent),
  smoke,
].sort((a, b) => a.depth - b.depth)
