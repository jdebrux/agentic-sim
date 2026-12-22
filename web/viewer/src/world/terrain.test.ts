import { describe, expect, it } from 'vitest'
import { cellAt, GROUNDS, HIGHLAND_SIZE, highlandRuns, LEVELS } from './highland'
import { CUT, cellRuns, organic } from './terrain'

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

it('bare rock shows only on the outline of the island', () => {
  const flat = () => ({ ground: 'grass' as const, level: 1 })
  const slots = (map: Parameters<typeof cellRuns>[0]) =>
    new Set(cellRuns(map, 0, 0, 0, 0, { middle: 0, base: () => 40 }).map((run) => run.slot))

  expect(slots((col, row) => (col === 0 && row === 0 ? flat() : undefined))).toContain('rockDark')
  expect(slots(flat)).not.toContain('rockDark')
})
