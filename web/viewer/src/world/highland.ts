/** A hand-written target scene: what the generator should learn to produce. */
import { lookFor } from '../art/creature'
import { CREATURE_BOX, creatureRuns } from '../art/drawCreature'
import { BARREL, BUSH, CRATE, LAMP_POST, SHOP, TREE_MODEL } from '../art/marketModels'
import type { Run } from '../art/pixels'
import { type Model, renderModel } from '../art/solid'
import { BLOSSOM_TREE } from '../art/worldModels'
import { PINE, ROCK, WILDFLOWERS } from './natureModels'
import { type Cell, type Ground, STEP, tileRuns } from './terrain'

export const HIGHLAND_SIZE = { width: 512, height: 416 } as const

/** Levels above water. Rows run down-left, columns down-right. */
export const LEVELS = [
  '4444443333222111',
  '4444443333222111',
  '4444433333222111',
  '4444333333221111',
  '3333333322221111',
  '3333332222111111',
  '2222222211111111',
  '2222221111111111',
  '1111111111111111',
  '1111111000000111',
  '1111111000000011',
  '1111111000000001',
  '1111110000000001',
  '1111100000000000',
]

/** g grass, r rock, p path, s stairs, w water, . nothing. */
export const GROUNDS = [
  'rrrrggggwwgggggg',
  'rrrrggggwwgggggg',
  'rrrpggggwwgggggg',
  'gggpggggwwgggggg',
  'gggsggggwwgggggg',
  'gggpggggwwgggggg',
  'gggsggggwwgggggg',
  'gggpggggwwgggggg',
  'gggsggggwwgggggg',
  'gggpgggwwwwwwggg',
  'gggpgggwwwwwwwgg',
  'pppppggwwwwwwwwg',
  'gggpggwwwwwwwwwg',
  'gggpg.wwwwwggg..',
]

const CODES: Record<string, Ground> = { g: 'grass', r: 'rock', p: 'path', s: 'stairs', w: 'water' }

export function cellAt(col: number, row: number): Cell | undefined {
  const ground = CODES[GROUNDS[row]?.[col] ?? '']
  return ground ? { ground, level: Number(LEVELS[row]?.[col]) } : undefined
}

/** Top vertex of tile (0, 0) at water level. */
const ORIGIN = { x: 240, y: 116 }

/** Screen position of a point in voxels, on the ground of the tile under it. */
function standing(x: number, y: number) {
  const level = cellAt(Math.floor(x / 8), Math.floor(y / 8))?.level ?? 0
  return { x: ORIGIN.x + (x - y) * 2, y: ORIGIN.y + x + y - level * STEP }
}

type Prop = readonly [Model, number, number]

/** Model, then position in voxels (eight to a tile). */
const PROPS: readonly Prop[] = [
  [PINE, 4, 4],
  [PINE, 20, 4],
  [PINE, 6, 20],
  [PINE, 46, 14],
  [PINE, 4, 36],
  [PINE, 46, 34],
  [ROCK, 14, 10],
  [ROCK, 28, 12],
  [ROCK, 38, 40],
  [TREE_MODEL, 4, 52],
  [TREE_MODEL, 14, 60],
  [TREE_MODEL, 46, 52],
  [TREE_MODEL, 90, 4],
  [TREE_MODEL, 108, 12],
  [TREE_MODEL, 100, 28],
  [TREE_MODEL, 122, 40],
  [TREE_MODEL, 86, 22],
  [BLOSSOM_TREE, 100, 52],
  [BLOSSOM_TREE, 116, 66],
  [BLOSSOM_TREE, 92, 60],
  [BLOSSOM_TREE, 44, 90],
  [BUSH, 20, 52],
  [BUSH, 52, 60],
  [BUSH, 118, 82],
  [BUSH, 84, 46],
  [ROCK, 44, 44],
  [ROCK, 50, 76],
  [ROCK, 108, 92],
  [ROCK, 90, 108],
  [WILDFLOWERS, 40, 64],
  [WILDFLOWERS, 96, 40],
  [WILDFLOWERS, 8, 66],
  [LAMP_POST, 21, 70],
  [LAMP_POST, 34, 50],
  [LAMP_POST, 21, 18],
  [LAMP_POST, 36, 86],
  [SHOP, 2, 68],
  [BARREL, 20, 82],
  [CRATE, 14, 84],
]

const AGENTS = [
  ['anthropic/claude', 28, 92],
  ['openai/gpt', 28, 44],
  ['gemini/pro', 44, 100],
  ['mistral/large', 28, 12],
] as const

const move = (runs: readonly Run[], by: { x: number; y: number }) =>
  runs.map((run) => ({ ...run, x: run.x + by.x, y: run.y + by.y }))

export function highlandRuns(): Run[] {
  // Everything is placed on a diagonal, so nearer ground hides what is behind it.
  const things = [
    ...PROPS.map(([model, x, y]) => ({
      // A building is drawn after the nearest tile it stands on; anything small, after its own.
      diagonal:
        model === SHOP
          ? Math.floor((x + 15) / 8) + Math.floor((y + 15) / 8)
          : Math.floor((x + Math.min(model.to[0], 8) / 2) / 8) + Math.floor((y + Math.min(model.to[1], 8) / 2) / 8),
      order: x + y,
      runs: () => move(renderModel(model), standing(x, y)),
    })),
    ...AGENTS.map(([model, x, y]) => ({
      diagonal: Math.floor(x / 8) + Math.floor(y / 8),
      order: x + y,
      runs: () => {
        const foot = standing(x, y)
        return creatureRuns(lookFor(model, model), foot.x - CREATURE_BOX.width / 2, foot.y - 22)
      },
    })),
  ].sort((a, b) => a.order - b.order)

  let runs: Run[] = []
  const cols = GROUNDS[0]?.length ?? 0
  for (let sum = 0; sum < cols + GROUNDS.length - 1; sum++) {
    for (let col = 0; col < cols; col++) {
      const row = sum - col
      const x = ORIGIN.x + (col - row) * 16
      const y = ORIGIN.y + sum * 8
      runs = runs.concat(tileRuns(cellAt, col, row, x, y))
    }
    for (const thing of things) if (thing.diagonal === sum) runs = runs.concat(thing.runs())
  }
  return runs
}
