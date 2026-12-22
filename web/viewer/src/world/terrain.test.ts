import { describe, expect, it } from 'vitest'
import { cellAt, GROUNDS, HIGHLAND_SIZE, highlandRuns, LEVELS } from './highland'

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
