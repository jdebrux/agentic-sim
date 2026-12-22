/** A hand-written target scene: what the generator should learn to produce. */
import { lookFor } from '../art/creature'
import { CREATURE_BOX, creatureRuns } from '../art/drawCreature'
import { BARREL, BUSH, CRATE, LAMP_POST, SHOP, TREE_MODEL } from '../art/marketModels'
import type { Run } from '../art/pixels'
import { type Model, renderModel } from '../art/solid'
import { BLOSSOM_TREE } from '../art/worldModels'
import { PINE, ROCK, WILDFLOWERS } from './natureModels'
import { type Cell, CUT, cellRuns, type Ground, organic, STAIRS, STEP, underside } from './terrain'

export const HIGHLAND_SIZE = { width: 512, height: 512 } as const

/** Levels above water. Rows run down-left, columns down-right. */
export const LEVELS = [
  '4444433333322111',
  '4444443333322111',
  '4444443333322111',
  '4444443333221111',
  '3333222222211111',
  '3333222222111111',
  '2222222222111111',
  '2222221111111111',
  '1111111111111111',
  '1111111000000111',
  '1111111000000011',
  '1111111000000001',
  '1111110000000001',
  '1111100000000000',
]

/** g grass, r rock, p path, s stairs, w water. */
export const GROUNDS = [
  'rrrrgggggwwggggg',
  'rrrrgggggwwggggg',
  'rrrpgggggwwggggg',
  'gggpggggwwgggggg',
  'gggsgggwwggggggg',
  'gggpgggwwggggggg',
  'gggsggggwwgggggg',
  'gggpgggggwwggggg',
  'gggsggggwwwggggg',
  'gggpgggwwwwwwggg',
  'gggpgggwwwwwwwgg',
  'pppppggwwwwwwwwg',
  'gggpggwwwwwwwwwg',
  'gggpggwwwwwwgggg',
]

const CODES: Record<string, Ground> = { g: 'grass', r: 'rock', p: 'path', s: 'stairs', w: 'water' }

export function cellAt(col: number, row: number): Cell | undefined {
  const ground = CODES[GROUNDS[row]?.[col] ?? '']
  return ground ? { ground, level: Number(LEVELS[row]?.[col]) } : undefined
}

/** Top vertex of tile (0, 0) at water level. */
const ORIGIN = { x: 240, y: 116 }

const ground = organic(cellAt, { cols: GROUNDS[0]?.length ?? 0, rows: GROUNDS.length }, 3)
/** Voxels per cell. */
const SPAN = 8 / CUT

/** The nearest cell a footprint stands on: the thing is drawn straight after it. */
const diagonalOf = (x: number, y: number, reach: readonly number[]) =>
  Math.floor((x + (reach[0] ?? 0)) / SPAN) + Math.floor((y + (reach[1] ?? 0)) / SPAN)

/** Screen position of a point in voxels, on the ground under it. */
function standing(x: number, y: number) {
  const level = ground(Math.floor(x / SPAN), Math.floor(y / SPAN))?.level ?? 0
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
  [TREE_MODEL, 94, 20],
  [BLOSSOM_TREE, 100, 52],
  [BLOSSOM_TREE, 116, 66],
  [BLOSSOM_TREE, 92, 60],
  [BLOSSOM_TREE, 44, 90],
  [BUSH, 34, 34],
  [ROCK, 52, 33],
  [BUSH, 6, 34],
  [ROCK, 8, 50],
  [BUSH, 42, 47],
  [ROCK, 58, 62],
  [BUSH, 86, 66],
  [ROCK, 110, 74],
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
  const stairs = GROUNDS.flatMap((line, row) => [...line].flatMap((code, col) => (code === 's' ? [{ col, row }] : [])))
  // Everything is placed on a diagonal, so nearer ground hides what is behind it.
  const things = [
    ...stairs.map(({ col, row }) => ({
      diagonal: (col + row + 2) * CUT - 2,
      order: (col + row) * 8,
      runs: () => move(renderModel(STAIRS), standing(col * 8, row * 8)),
    })),
    ...PROPS.map(([model, x, y]) => ({
      diagonal: diagonalOf(x, y, model === SHOP ? [15, 15] : [3, 3]),
      order: x + y,
      runs: () => move(renderModel(model), standing(x, y)),
    })),
    ...AGENTS.map(([model, x, y]) => ({
      diagonal: diagonalOf(x, y, [4, 4]),
      order: x + y,
      runs: () => {
        const foot = standing(x, y)
        return creatureRuns(lookFor(model, model), foot.x - CREATURE_BOX.width / 2, foot.y - 22)
      },
    })),
  ].sort((a, b) => a.order - b.order)

  let runs: Run[] = []
  const cols = (GROUNDS[0]?.length ?? 0) * CUT
  const rows = GROUNDS.length * CUT
  const under = underside(ground, cols, rows, ORIGIN, ORIGIN.x + (cols - rows) * (8 / CUT))
  runs = runs.concat(under.rock)
  for (let sum = 0; sum < cols + rows - 1; sum++) {
    for (let col = 0; col < cols; col++) {
      const row = sum - col
      if (row < 0 || row >= rows) continue
      const x = ORIGIN.x + (col - row) * (16 / CUT)
      const y = ORIGIN.y + sum * (8 / CUT)
      runs = runs.concat(cellRuns(ground, col, row, x, y, under))
    }
    for (const thing of things) if (thing.diagonal === sum) runs = runs.concat(thing.runs())
  }
  return runs
}
