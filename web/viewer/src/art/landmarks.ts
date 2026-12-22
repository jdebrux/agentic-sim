/** What stands where in the plaza and the park, in voxels from each one's top-left tile. */

import {
  BASIN,
  CAFE,
  CLOCK_TOWER,
  GARDEN_ROCK,
  HEDGE,
  KOI,
  LILY_PADS,
  NOTICE_BOARD,
  parasol,
  RAIL,
  STATUE,
  STONE_LANTERN,
  TEA_HOUSE,
} from './landmarkModels'
import { BARREL, BENCH, CART, CRATE, FLOWER_BED, LAMP_POST, SIGNPOST } from './marketModels'
import type { Model } from './solid'
import { ARCH, BLOSSOM_TREE, PAGODA, TORII } from './worldModels'

/** Model, x, y, and height: 1 stands on the ground, 0 on the water. */
export type Placement = readonly [Model, number, number, number?]

/** G grass, C cobble, P path, W water. */
export const PLAZA_TERRAIN = [
  'CCCPCCCC',
  'CCCPCCCC',
  'CCCPCCCC',
  'CCCPCCCC',
  'PPPPCCCC',
  'CCCCCCCC',
  'GCCCCCCG',
  'GGCCCCGG',
]

export const PARK_TERRAIN = [
  'GGGGGGGGGGG',
  'GGGGWWWWGGG',
  'GGGWWWWWWGG',
  'PPPWWWGGWGG',
  'GGPWWWGGWGG',
  'GGPWWWWWWGG',
  'GGPPWWWWGGG',
  'GGGPPGGCCCC',
  'GGGGPGGCCCC',
  'GGGPPGGCCCC',
  'GGGGPGGCCCC',
]

/** The walk through each landmark, as voxel rectangles [x, y, width, depth]. Props MUST stay off them. */
export const PLAZA_WALK = [
  [0, 33, 32, 7],
  [25, 0, 7, 40],
] as const
export const PARK_WALK = [[33, 56, 7, 32]] as const

export const PLAZA_PROPS: readonly Placement[] = [
  [CAFE, 3, 4],
  [CLOCK_TOWER, 42, 4],
  [BARREL, 18, 21],
  [CRATE, 19, 27],
  [parasol('red'), 10, 23],
  [parasol('blue'), 57, 42],
  [STATUE, 44, 30],
  [NOTICE_BOARD, 3, 45],
  [BENCH, 16, 49],
  [SIGNPOST, 37, 43],
  [CART, 40, 51],
  [FLOWER_BED, 3, 34 - 8],
  [HEDGE, 20, 60],
  [HEDGE, 34, 60],
  [HEDGE, 50, 56],
  [LAMP_POST, 20, 29],
  [LAMP_POST, 36, 14],
  [LAMP_POST, 14, 54],
  [LAMP_POST, 57, 50],
]

export const PARK_PROPS: readonly Placement[] = [
  [TEA_HOUSE, 3, 3],
  [PAGODA, 49, 25],
  [ARCH, 22, 28, 0],
  [TORII, 28, 68],
  [LILY_PADS, 40, 12, 0],
  [LILY_PADS, 26, 40, 0],
  [KOI, 30, 16, 0],
  [KOI, 50, 42, 0],
  [BLOSSOM_TREE, 34, 2],
  [BLOSSOM_TREE, 10, 46],
  [BLOSSOM_TREE, 16, 72],
  [BLOSSOM_TREE, 72, 8],
  [BLOSSOM_TREE, 80, 32],
  [BLOSSOM_TREE, 76, 50],
  [STONE_LANTERN, 20, 30],
  [STONE_LANTERN, 24, 56],
  [STONE_LANTERN, 46, 62],
  [STONE_LANTERN, 46, 80],
  [BASIN, 8, 34],
  [BENCH, 4, 58],
  [BENCH, 66, 48],
  [GARDEN_ROCK, 64, 64],
  [GARDEN_ROCK, 74, 76],
  [GARDEN_ROCK, 62, 80],
  [FLOWER_BED, 13, 62],
  [RAIL, 0, 85],
  [RAIL, 16, 85],
  [RAIL, 56, 85],
  [RAIL, 72, 85],
]

/** Models that pool light on the ground at night. */
export const LIGHTS: ReadonlySet<Model> = new Set([LAMP_POST, STONE_LANTERN])
