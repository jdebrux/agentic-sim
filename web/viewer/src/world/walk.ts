/**
 * Finds the way across the island on foot. The island is a grid of small cells.
 * Ways follow roads where they can, climb only by stairs and go round anything
 * solid.
 */
import { tileAt, WORLD_TILES, type World } from './generate'

/** Voxels per cell. */
const CELL = 2
const PER_TILE = 8 / CELL
const SIZE = WORLD_TILES * PER_TILE
/** What each cell costs to cross. Roads are cheap, so creatures keep to them. */
const ROAD = 1
const OPEN = 3
/** Extra cost beside something solid, so creatures don't scrape past it. */
const BESIDE = 4
/** Extra cost of turning, which keeps ways straight. */
const TURN = 1

export interface Point {
  x: number
  y: number
}

/** The level underfoot at a voxel, part of the way up on stairs. */
export function levelAt(world: World, { x, y }: Point): number {
  const row = Math.floor(y / 8)
  const tile = tileAt(world, Math.floor(x / 8), row)
  return tile.level + (tile.kind === 'stairs' ? 1 - (y - row * 8) / 8 : 0)
}

const STEPS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const

interface Cell {
  cost: number
  level: number
  stairs: boolean
}

/** A binary heap of [priority, state]. */
function push(heap: [number, number][], item: [number, number]) {
  let i = heap.push(item) - 1
  while (i > 0) {
    const up = (i - 1) >> 1
    const parent = heap[up] as [number, number]
    if (parent[0] <= item[0]) break
    heap[i] = parent
    i = up
  }
  heap[i] = item
}

function pop(heap: [number, number][]): [number, number] | undefined {
  const top = heap[0]
  const last = heap.pop()
  if (!last || heap.length === 0) return top
  let i = 0
  for (;;) {
    let next = i * 2 + 1
    const right = heap[next + 1]
    if (right && right[0] < (heap[next] as [number, number])[0]) next++
    const child = heap[next]
    if (!child || child[0] >= last[0]) break
    heap[i] = child
    i = next
  }
  heap[i] = last
  return top
}

/** `solid` lists the voxels nothing can walk through. */
export function walkGrid(world: World, solid: readonly Point[]) {
  const cells: Cell[] = Array.from({ length: SIZE * SIZE }, (_, i) => {
    const tile = tileAt(world, Math.floor((i % SIZE) / PER_TILE), Math.floor(Math.floor(i / SIZE) / PER_TILE))
    const dry = tile.kind !== 'void' && tile.kind !== 'water'
    const road = tile.kind === 'road' || tile.kind === 'bridge' || tile.kind === 'stairs' || tile.kind === 'cobble'
    return { cost: dry ? (road ? ROAD : OPEN) : 0, level: tile.level, stairs: tile.kind === 'stairs' }
  })
  const cellOf = ({ x, y }: Point) => Math.floor(y / CELL) * SIZE + Math.floor(x / CELL)

  const blocked = new Set(solid.map(cellOf))
  for (const i of blocked) {
    const cell = cells[i]
    if (cell) cell.cost = 0
  }
  for (const i of blocked) {
    for (const [dx, dy] of STEPS) {
      const beside = cells[i + dx + dy * SIZE]
      if (beside && beside.cost > 0 && beside.cost < BESIDE) beside.cost += BESIDE
    }
  }

  /** Whether a creature can go from cell `a` to its neighbour `b`, `dy` rows down. */
  const passable = (a: Cell, b: Cell, dy: number) => {
    if (a.stairs === b.stairs) return a.level === b.level
    // Stairs are entered from the foot or the head, never the side. They climb towards -y.
    const [flight, other, towards] = a.stairs ? [a, b, dy] : [b, a, -dy]
    return (towards === -1 && other.level === flight.level + 1) || (towards === 1 && other.level === flight.level)
  }

  /** The corners of the cheapest way, ends included, or undefined if there is none. */
  return function route(from: Point, to: Point): Point[] | undefined {
    const start = cellOf(from)
    const goal = cellOf(to)
    // A state is a cell and the direction it was entered from.
    const best = new Map<number, number>()
    const came = new Map<number, number>()
    const heap: [number, number][] = []
    for (let dir = 0; dir < 4; dir++) {
      best.set(start * 4 + dir, 0)
      push(heap, [0, start * 4 + dir])
    }
    let end: number | undefined
    for (let next = pop(heap); next; next = pop(heap)) {
      const state = next[1]
      const here = state >> 2
      if (here === goal) {
        end = state
        break
      }
      const spent = best.get(state) as number
      const cell = cells[here] as Cell
      for (const [dir, [dx, dy]] of STEPS.entries()) {
        const col = (here % SIZE) + dx
        const there = here + dx + dy * SIZE
        const target = cells[there]
        if (col < 0 || col >= SIZE || !target || !passable(cell, target, dy)) continue
        // The goal MAY be beside or inside something solid: it is where the creature already stands.
        const cost = target.cost || (there === goal ? OPEN : 0)
        if (cost === 0) continue
        const total = spent + cost + (dir === (state & 3) ? 0 : TURN)
        const key = there * 4 + dir
        if (total >= (best.get(key) ?? Number.POSITIVE_INFINITY)) continue
        best.set(key, total)
        came.set(key, state)
        const short = Math.abs(col - (goal % SIZE)) + Math.abs(Math.floor(there / SIZE) - Math.floor(goal / SIZE))
        push(heap, [total + short * ROAD, key])
      }
    }
    if (end === undefined) return undefined

    const path: number[] = []
    for (let state: number | undefined = end; state !== undefined; state = came.get(state)) path.push(state >> 2)
    path.reverse()
    const corners = path
      .filter(
        (cell, i) => i > 0 && i < path.length - 1 && cell - (path[i - 1] as number) !== (path[i + 1] as number) - cell,
      )
      .map((i) => ({ x: (i % SIZE) * CELL + 1, y: Math.floor(i / SIZE) * CELL + 1 }))
    return [from, ...corners, to]
  }
}
