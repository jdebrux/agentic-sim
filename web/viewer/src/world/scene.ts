/** Bakes a generated world into images: terrain in chunks, everything upright as one sprite each. */

import { lookFor } from '../art/creature'
import { CREATURE_BOX, creatureRuns, IDLE_FRAMES } from '../art/drawCreature'
import { EMOTE_ICONS } from '../art/emotes'
import { CAP_HEIGHT, textRuns, textWidth } from '../art/font'
import { LIGHTS, PARK_PROPS, PARK_TERRAIN, PLAZA_PROPS, PLAZA_TERRAIN, type Placement } from '../art/landmarks'
import { ITEMS, LAMPS, lightPool, MARKET_ORIGIN, AGENTS as RESIDENTS, TERRAIN } from '../art/market'
import { BUSH, TREE_MODEL } from '../art/marketModels'
import { PALETTES, type Palette } from '../art/palette'
import { colourOf, mapRuns, type Paint, type PixelMap, type Run } from '../art/pixels'
import { type Model, renderModel } from '../art/solid'
import { BLOSSOM_TREE } from '../art/worldModels'
import type { Emote } from './emotes'
import {
  type Decoration,
  generateWorld,
  type Kind,
  LANDMARK_LEVEL,
  type Landmark,
  SIZE as TILES,
  tileAt,
  WORLD_TILES,
  type World,
} from './generate'
import { PINE, ROCK, WILDFLOWERS } from './natureModels'
import { type Cell, CUT, cellRuns, type Ground, organic, STAIRS, STEP, type Underside, underside } from './terrain'
import { type Point, walkGrid } from './walk'

export type Mode = 'day' | 'night'

export const LANDMARKS: readonly Landmark[] = [
  { id: 'market', terrain: TERRAIN },
  { id: 'plaza', terrain: PLAZA_TERRAIN },
  { id: 'park', terrain: PARK_TERRAIN },
]

/** Voxels that a model fills where a creature's body would be. */
function footprint({ from, to, at }: Model, x: number, y: number): Point[] {
  const filled: Point[] = []
  for (let dx = from[0]; dx < to[0]; dx++) {
    for (let dy = from[1]; dy < to[1]; dy++) {
      for (let z = 0; z < 5; z++) {
        if (!at(dx, dy, z)) continue
        filled.push({ x: x + dx, y: y + dy })
        break
      }
    }
  }
  return filled
}

/** Everything a creature MUST walk round. */
export function obstacles(world: World): Point[] {
  const at = (id: Landmark['id']) => ({ x: world.origins[id].col * 8, y: world.origins[id].row * 8 })
  const props = (id: 'plaza' | 'park', placed: readonly Placement[]) =>
    // Height 0 is on water, which is already closed.
    placed.flatMap(([model, x, y, high = 1]) => (high === 0 ? [] : footprint(model, at(id).x + x, at(id).y + y)))
  const market = ITEMS.flatMap(({ solid }) =>
    solid ? footprint(solid.model, at('market').x + solid.x, at('market').y + solid.y) : [],
  )
  const plants = world.decorations.flatMap(({ kind, col, row, dx, dy }) =>
    kind === 'flowers' ? [] : [{ x: col * 8 + dx, y: row * 8 + dy }],
  )
  return [...market, ...props('plaza', PLAZA_PROPS), ...props('park', PARK_PROPS), ...plants]
}

export interface Picture {
  image: HTMLCanvasElement
  x: number
  y: number
}

export interface Sprite extends Picture {
  /** Larger is nearer the viewer. */
  depth: number
}

export interface Scene {
  world: World
  width: number
  height: number
  ground: Picture[]
  sprites: Sprite[]
  /** Creature positions and frames after `step` units of walking. */
  walkers: (step: number) => Sprite[]
  /** A creature standing on a world voxel. */
  creature: (model: string, id: string, x: number, y: number, level: number, step: number) => Sprite
  /** A small sign hanging over a world voxel. */
  sign: (text: string, x: number, y: number, level: number) => Sprite
  /** A name on a plate, placed from the middle of its top edge. */
  nameplate: (name: string) => Picture
  /** A speech bubble, placed from the tip of its tail. Not cached: what is said has no end. */
  bubble: (lines: readonly string[]) => Picture
  /** An icon to hang overhead, placed from the middle of its bottom edge. */
  icon: (emote: Emote) => Picture
  /** The way on foot between two voxels. */
  route: (from: Point, to: Point) => Point[] | undefined
  timings: { generate: number; bake: number }
}

const CHUNK = 8
const HEADROOM = 128
export const MIDDLE = WORLD_TILES * 16
const SIZE = { width: WORLD_TILES * 32, height: WORLD_TILES * 16 + HEADROOM + 176 }

/** Screen position of a world voxel on ground of the given level. */
export const point = (x: number, y: number, level: number) => ({
  x: MIDDLE + (x - y) * 2,
  y: HEADROOM + x + y - level * STEP,
})

const GROUNDS: Record<Exclude<Kind, 'void'>, Ground> = {
  water: 'water',
  meadow: 'grass',
  forest: 'forest',
  grove: 'grove',
  rock: 'rock',
  cobble: 'rock',
  road: 'path',
  bridge: 'path',
  // The flight itself is a sprite standing on a path.
  stairs: 'path',
}

/** Draws runs into an image cropped to what they cover. `x` and `y` are its top-left corner. */
function bakeRuns(runs: readonly Run[], palette: Palette): Picture {
  let left = Number.POSITIVE_INFINITY
  let top = Number.POSITIVE_INFINITY
  let right = Number.NEGATIVE_INFINITY
  let bottom = Number.NEGATIVE_INFINITY
  for (const run of runs) {
    left = Math.min(left, run.x)
    top = Math.min(top, run.y)
    right = Math.max(right, run.x + run.w)
    bottom = Math.max(bottom, run.y + 1)
  }
  const image = document.createElement('canvas')
  image.width = right - left
  image.height = bottom - top
  const context = image.getContext('2d') as CanvasRenderingContext2D
  const data = context.createImageData(image.width, image.height)
  const pixels = new Uint32Array(data.data.buffer)
  for (const run of runs) {
    const rgb = colourOf(run.slot, palette)
    // ImageData is RGBA in memory, so a little-endian word reads ABGR.
    const abgr = (0xff000000 | ((rgb & 0xff) << 16) | (rgb & 0xff00) | (rgb >> 16)) >>> 0
    const start = (run.y - top) * image.width + run.x - left
    pixels.fill(abgr, start, start + run.w)
  }
  context.putImageData(data, 0, 0)
  return { image, x: left, y: top }
}

/** The world's tiles as the terrain renderer wants them: cells with bent borders. */
function terrainOf(world: World) {
  // The renderer cuts the outline, so it needs ground everywhere: a tile past
  // the edge borrows from the nearest one towards the middle. A gap here would
  // show as a slot of sky through the island.
  const towards = (v: number) => v + Math.sign(Math.floor(WORLD_TILES / 2) - v)
  const cellAt = (col: number, row: number): Cell | undefined => {
    const { kind, level } = tileAt(world, col, row)
    return kind === 'void' ? cellAt(towards(col), towards(row)) : { ground: GROUNDS[kind], level }
  }
  const nearWater = (col: number, row: number) =>
    [-1, 0, 1].some((dc) => [-1, 0, 1].some((dr) => tileAt(world, col + dc, row + dr).kind === 'water'))
  // Landmarks, roads, stairs and water keep straight edges. A bent bank breaks into scraps.
  const straight = (col: number, row: number) => {
    const { kind } = tileAt(world, col, row)
    return world.built.has(row * WORLD_TILES + col) || kind === 'stairs' || kind === 'road' || nearWater(col, row)
  }
  const map = organic(cellAt, TILES, world.seed, straight)
  const cells = WORLD_TILES * CUT
  const under = underside(map, cells, cells, { x: MIDDLE, y: HEADROOM }, MIDDLE)

  const drawWith = (shape: Underside) => (col: number, row: number) => {
    const x = MIDDLE + (col - row) * (16 / CUT)
    const y = HEADROOM + (col + row) * (8 / CUT)
    return cellRuns(map, col, row, x, y, shape)
  }
  // A tile redrawn to hide props MUST NOT hang rock over the ground in front of it.
  return {
    rock: under.rock,
    ground: drawWith(under),
    occluder: drawWith({ middle: MIDDLE, rock: [], base: () => 0 }),
  }
}

/** Runs for a square block of cells, far to near. */
function blockOfCells(draw: (col: number, row: number) => Run[], col: number, row: number, size: number): Run[] {
  let runs: Run[] = []
  for (let sum = 0; sum < size * 2 - 1; sum++) {
    for (let i = 0; i < size; i++) {
      const j = sum - i
      if (j >= 0 && j < size) runs = runs.concat(draw(col + i, row + j))
    }
  }
  return runs
}

const DECORATIONS: Record<Decoration, Model> = {
  tree: TREE_MODEL,
  pine: PINE,
  blossom: BLOSSOM_TREE,
  bush: BUSH,
  rock: ROCK,
  flowers: WILDFLOWERS,
}

/** Every lamp post on the island, in world voxels, with the level it stands on. */
function lamps({ origins }: World) {
  const within = (id: Landmark['id'], x: number, y: number) => ({
    x: origins[id].col * 8 + x,
    y: origins[id].row * 8 + y,
    level: LANDMARK_LEVEL[id],
  })
  const posts = (id: 'plaza' | 'park', props: readonly Placement[]) =>
    props.filter(([model]) => LIGHTS.has(model)).map(([, x, y]) => within(id, x, y))
  return [
    ...LAMPS.map(([x, y]) => within('market', x, y)),
    ...posts('plaza', PLAZA_PROPS),
    ...posts('park', PARK_PROPS),
  ]
}

const middle = (model: Model) => (model.from[0] + model.to[0] + model.from[1] + model.to[1]) / 2

const AGENTS = [
  { id: 'trader', model: 'openai/gpt', start: 0 },
  { id: 'innkeeper', model: 'anthropic/claude', start: 0.35 },
  { id: 'wisher', model: 'gemini/pro', start: 0.6 },
] as const

/** Longer location names are cut off, so one can't cover the island. */
const SIGN_LENGTH = 20

/** Rows from one line of text to the next. */
const LINE = 9
const PAD = 2

/** Lines of text, centred on a filled box that grows to hold accents and tails. */
function plate(lines: readonly string[], fill: Paint, paint: Paint) {
  const width = Math.max(1, ...lines.map(textWidth)) + PAD * 2
  const middle = Math.floor(width / 2)
  const text = lines.flatMap((line, i) => textRuns(line, middle - Math.floor(textWidth(line) / 2), i * LINE, paint))
  const top = Math.min(-PAD, ...text.map((run) => run.y - 1))
  const end = Math.max((lines.length - 1) * LINE + CAP_HEIGHT + PAD, ...text.map((run) => run.y + 2))
  const box = Array.from({ length: end - top }, (_, row): Run => ({ x: 0, y: top + row, w: width, slot: fill }))
  return { runs: [...box, ...text], width, middle, top, end }
}

/** A plate with an outline, cut corners and a tail pointing down. */
function bubbleRuns(lines: readonly string[]) {
  const { runs, width, middle, top, end } = plate(lines, 'cream', 'ink')
  const ink = (x: number, y: number, w: number): Run => ({ x, y, w, slot: 'ink' })
  const sides = Array.from({ length: end - top }, (_, row) => [ink(-1, top + row, 1), ink(width, top + row, 1)])
  const tail = [
    ink(middle - 2, end, 5),
    { x: middle - 1, y: end, w: 3, slot: 'cream' } as const,
    ink(middle - 1, end + 1, 3),
    { x: middle, y: end + 1, w: 1, slot: 'cream' } as const,
    ink(middle, end + 2, 1),
  ]
  return [...runs, ...sides.flat(), ink(0, top - 1, width), ink(0, end, width), ...tail]
}

/** Rows and columns of an icon's badge. */
const BADGE = 11

/** An icon centred on a round-cornered badge, so that it reads against anything. */
function badgeRuns(icon: PixelMap): Run[] {
  const across = (y: number, x: number, w: number, slot: Paint): Run => ({ x, y, w, slot })
  const sides = Array.from({ length: BADGE - 2 }, (_, i) => [
    across(i + 1, 0, BADGE, 'ink'),
    across(i + 1, 1, BADGE - 2, 'cream'),
  ])
  const centred = (size: number) => Math.floor((BADGE - size) / 2)
  return [
    across(0, 1, BADGE - 2, 'ink'),
    ...sides.flat(),
    across(BADGE - 1, 1, BADGE - 2, 'ink'),
    ...mapRuns(icon, centred(icon.rows[0]?.length ?? 0), centred(icon.rows.length)),
  ]
}

/** Creatures and signs, baked on first use and then shared. */
function figures(palette: Palette) {
  const cache = new Map<string, Picture>()
  const baked = (key: string, runs: () => Run[]) => {
    const picture = cache.get(key) ?? bakeRuns(runs(), palette)
    cache.set(key, picture)
    return picture
  }

  const creature: Scene['creature'] = (model, id, x, y, level, step) => {
    const frame = Math.floor(step / 3) % IDLE_FRAMES
    const picture = baked(JSON.stringify([model, id, frame]), () => creatureRuns(lookFor(model, id), 0, 0, frame))
    const foot = point(x, y, level)
    return {
      image: picture.image,
      x: foot.x - CREATURE_BOX.width / 2 + picture.x,
      y: foot.y - 22 + picture.y,
      depth: x + y - 1,
    }
  }

  /** A picture to be placed from its bottom or top middle. */
  const hung = (picture: Picture, from: 'top' | 'bottom'): Picture => ({
    image: picture.image,
    x: -Math.floor(picture.image.width / 2),
    y: from === 'top' ? 0 : -picture.image.height,
  })

  const nameplate: Scene['nameplate'] = (name) =>
    hung(
      baked(`name ${name}`, () => plate([name], 'ink', 'cream').runs),
      'top',
    )

  const bubble: Scene['bubble'] = (lines) => hung(bakeRuns(bubbleRuns(lines), palette), 'bottom')

  const sign: Scene['sign'] = (text, x, y, level) => {
    const short = text.slice(0, SIGN_LENGTH)
    const picture = baked(`sign ${short}`, () => plate([short], 'ink', 'cream').runs)
    const at = hung(picture, 'bottom')
    const foot = point(x, y, level)
    // Signs are drawn over everything, or a building could hide one.
    return { image: at.image, x: foot.x + at.x, y: foot.y - 27 + at.y, depth: 10_000 }
  }

  const icon: Scene['icon'] = (emote) =>
    hung(
      baked(`icon ${emote}`, () => badgeRuns(EMOTE_ICONS[emote])),
      'bottom',
    )

  return { creature, sign, nameplate, bubble, icon }
}

/** Sample creatures walking the route there and back. */
function walkers(world: World, creature: Scene['creature']): Scene['walkers'] {
  const stops = world.route.map(({ col, row }) => ({ x: col * 8 + 4, y: row * 8 + 4 }))
  const legs = stops.slice(1).map((to, i) => {
    const from = stops[i] ?? to
    return { from, to, length: Math.abs(to.x - from.x) + Math.abs(to.y - from.y) }
  })
  const total = legs.reduce((sum, leg) => sum + leg.length, 0)
  return (step) =>
    AGENTS.map(({ id, model, start }) => {
      const lap = (start * total + step) % (total * 2)
      let left = lap > total ? total * 2 - lap : lap
      let at = stops[0] ?? { x: 0, y: 0 }
      for (const { from, to, length } of legs) {
        at = to
        if (left <= length) {
          const t = length === 0 ? 0 : left / length
          at = { x: Math.round(from.x + (to.x - from.x) * t), y: Math.round(from.y + (to.y - from.y) * t) }
          break
        }
        left -= length
      }
      const col = Math.floor(at.x / 8)
      const row = Math.floor(at.y / 8)
      const tile = tileAt(world, col, row)
      const climb = tile.kind === 'stairs' ? 1 - (at.y - row * 8) / 8 : 0
      return creature(model, id, at.x, at.y, tile.level + climb, step)
    })
}

const RESIDENT_IDS: ReadonlySet<string> = new Set(RESIDENTS.map((resident) => resident.id))

/** `residents` adds sample creatures. A live view MUST NOT show agents that don't exist. */
export function buildScene(seed: number, mode: Mode, residents = true): Scene {
  const started = performance.now()
  const world = generateWorld(seed, LANDMARKS)
  const generated = performance.now()
  const palette = PALETTES[mode]

  const draw = terrainOf(world)
  const ground: Picture[] = [bakeRuns(draw.rock, palette)]
  const chunks = WORLD_TILES / CHUNK
  // Far chunks first: nearer ground covers the sides of what lies behind it.
  for (let sum = 0; sum < chunks * 2 - 1; sum++) {
    for (let cx = 0; cx < chunks; cx++) {
      const cy = sum - cx
      if (cy < 0 || cy >= chunks) continue
      const runs = blockOfCells(draw.ground, cx * CHUNK * CUT, cy * CHUNK * CUT, CHUNK * CUT)
      if (runs.length > 0) ground.push(bakeRuns(runs, palette))
    }
  }

  if (mode === 'night') {
    for (const { x, y, level } of lamps(world)) {
      const at = point(x, y, level)
      ground.push(bakeRuns(lightPool(at.x, at.y), palette))
    }
  }

  const sprites: Sprite[] = []
  const cache = new Map<unknown, Picture>()
  const baked = (key: unknown, runs: () => Run[]) => {
    const picture = cache.get(key) ?? bakeRuns(runs(), palette)
    cache.set(key, picture)
    return picture
  }
  const put = (picture: Picture, x: number, y: number, depth: number) =>
    sprites.push({ image: picture.image, x: picture.x + x, y: picture.y + y, depth })
  const stand = (model: Model, x: number, y: number, level: number) => {
    const at = point(x, y, level)
    put(
      baked(model, () => renderModel(model)),
      at.x,
      at.y,
      x + y + middle(model),
    )
  }

  // Ground that stands above what is behind it is drawn again among the props, so it hides them.
  for (let row = 0; row < WORLD_TILES; row++) {
    for (let col = 0; col < WORLD_TILES; col++) {
      const { kind, level } = tileAt(world, col, row)
      if (kind === 'stairs') {
        const at = point(col * 8, row * 8, level)
        put(
          baked(STAIRS, () => renderModel(STAIRS)),
          at.x,
          at.y,
          (col + row) * 8,
        )
      }
      if (kind === 'void' || world.built.has(row * WORLD_TILES + col)) continue
      const hides = [tileAt(world, col - 1, row), tileAt(world, col, row - 1), tileAt(world, col - 1, row - 1)].some(
        (behind) => behind.kind !== 'void' && level - behind.level >= 0.75,
      )
      if (!hides) continue
      const runs = blockOfCells(draw.occluder, col * CUT, row * CUT, CUT)
      // Behind everything on its own tile, in front of everything on the tiles behind.
      if (runs.length > 0) put(bakeRuns(runs, palette), 0, 0, (col + row) * 8 - 0.5)
    }
  }

  for (const { kind, col, row, dx, dy } of world.decorations) {
    const model = DECORATIONS[kind]
    const flat = kind === 'flowers'
    const at = point(col * 8 + (flat ? 0 : dx), row * 8 + (flat ? 0 : dy), tileAt(world, col, row).level)
    put(
      baked(model, () => renderModel(model)),
      at.x,
      at.y,
      (col + row) * 8 + (flat ? 4 : dx + dy),
    )
  }

  const furnish = (id: 'plaza' | 'park', props: readonly Placement[]) => {
    const { col, row } = world.origins[id]
    // A prop's level 0 is the landmark's water, half a level down.
    for (const [model, x, y, high = 1] of props) {
      stand(model, col * 8 + x, row * 8 + y, LANDMARK_LEVEL[id] - (1 - high) / 2)
    }
  }
  furnish('plaza', PLAZA_PROPS)
  furnish('park', PARK_PROPS)

  const market = world.origins.market
  const origin = point(market.col * 8, market.row * 8, LANDMARK_LEVEL.market - 0.5)
  for (const item of ITEMS) {
    if (!residents && RESIDENT_IDS.has(item.id)) continue
    const picture = bakeRuns(item.runs(0), palette)
    put(picture, origin.x - MARKET_ORIGIN.x, origin.y - MARKET_ORIGIN.y, item.depth + (market.col + market.row) * 8)
  }

  const { creature, sign, nameplate, bubble, icon } = figures(palette)
  const walk = walkers(world, creature)
  sprites.sort((a, b) => a.depth - b.depth)
  // Built on the first walk: a still world never needs it.
  let grid: Scene['route'] | undefined
  return {
    route: (from, to) => {
      grid ??= walkGrid(world, obstacles(world))
      return grid(from, to)
    },
    world,
    ...SIZE,
    ground,
    sprites,
    walkers: walk,
    creature,
    sign,
    nameplate,
    bubble,
    icon,
    timings: { generate: generated - started, bake: performance.now() - generated },
  }
}
