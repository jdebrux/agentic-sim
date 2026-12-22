import { describe, expect, it } from 'vitest'
import { cellAt, GROUNDS, HIGHLAND_SIZE, highlandRuns, LEVELS } from './highland'
import { CUT, cellRuns, organic, underside } from './terrain'

const cells = GROUNDS.flatMap((line, row) => [...line].map((_, col) => ({ col, row, cell: cellAt(col, row) })))

describe('highland study', () => {
  it('has a level for every tile', () => {
    expect(LEVELS.map((line) => line.length)).toEqual(GROUNDS.map((line) => line.length))
  })

  it('never drops more than two levels at once', () => {
    const drops = cells.filter(({ col, row, cell }) =>
      [cellAt(col + 1, row), cellAt(col, row + 1)].some((n) => cell && n && Math.abs(cell.level - n.level) > 2),
    )
    expect(drops).toEqual([])
  })

  it('only lets water run towards the viewer', () => {
    const uphill = cells.filter(({ col, row, cell }) => {
      const next = cellAt(col, row + 1)
      return cell?.ground === 'water' && next?.ground === 'water' && next.level > cell.level
    })
    expect(uphill).toEqual([])
  })

  it('puts every stair below a step up', () => {
    const broken = cells.filter(
      ({ col, row, cell }) => cell?.ground === 'stairs' && cellAt(col, row - 1)?.level !== cell.level + 1,
    )
    expect(broken).toEqual([])
  })

  it('fits inside the view', () => {
    const outside = highlandRuns().filter(
      (r) => r.x < 0 || r.x + r.w > HIGHLAND_SIZE.width || r.y < 0 || r.y >= HIGHLAND_SIZE.height,
    )
    expect(outside.slice(0, 5)).toEqual([])
  })
})

describe('organic', () => {
  it('has no cells past the map, where they would never be drawn', () => {
    const map = organic(() => ({ ground: 'grass', level: 1 }), { cols: 4, rows: 4 }, 1)
    const outside = [-1, 4 * CUT].flatMap((edge) =>
      Array.from({ length: 4 * CUT }, (_, i) => [map(edge, i), map(i, edge)]).flat(),
    )
    expect(outside.filter(Boolean)).toEqual([])
  })
})

it('hangs rock below the outline and never over the ground', () => {
  const map = (col: number, row: number) =>
    col >= 0 && row >= 0 && col < 8 && row < 8 ? { ground: 'grass' as const, level: 0 } : undefined
  const under = underside(map, 8, 8, { x: 100, y: 0 }, 100)
  const ground = Array.from({ length: 64 }, (_, i) => cellRuns(map, i % 8, Math.floor(i / 8), 0, 0, under)).flat()

  expect(ground.map((run) => run.slot)).not.toContain('rock')
  expect(under.rock.map((run) => run.slot)).toContain('rock')
  // The front corner of an 8×8 map is its lowest ground.
  expect(under.rock.filter((run) => run.x === 100).every((run) => run.y >= 31)).toBe(true)
})
