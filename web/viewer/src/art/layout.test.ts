import { describe, expect, it } from 'vitest'
import { isGround, labelRuns, ROUTE_LENGTH, railRuns, routePoint, sceneryRuns, WORLD_SIZE, walkerRuns } from './layout'

describe('world layout', () => {
  it('keeps a walkable route from the market to the park', () => {
    const gaps = Array.from({ length: ROUTE_LENGTH + 1 }, (_, d) => routePoint(d)).filter(({ x, y }) => !isGround(x, y))
    expect(gaps).toEqual([])
  })

  it('has open sky between the islands', () => {
    expect(isGround(116, 60)).toBe(false)
    expect(isGround(140, -20)).toBe(false)
  })

  it('fits inside the view', () => {
    const outside = [sceneryRuns('night'), railRuns, labelRuns('day'), walkerRuns(0)]
      .flat()
      .filter((r) => r.x < 0 || r.x + r.w > WORLD_SIZE.width || r.y < 0 || r.y >= WORLD_SIZE.height)
    expect(outside.slice(0, 5)).toEqual([])
  })
})
