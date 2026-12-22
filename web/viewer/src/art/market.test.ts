import { describe, expect, it } from 'vitest'
import { AGENTS, backgroundRuns, ITEMS, MARKET_SIZE } from './market'

describe('market square', () => {
  it('keeps the whole scene inside the view', () => {
    const outside = [{ id: 'background', runs: () => backgroundRuns('night') }, ...ITEMS].flatMap((item) =>
      item
        .runs(0)
        .filter((r) => r.x < 0 || r.x + r.w > MARKET_SIZE.width || r.y < 0 || r.y >= MARKET_SIZE.height)
        .slice(0, 1)
        .map((r) => `${item.id}: ${r.x},${r.y}`),
    )
    expect(outside).toEqual([])
  })

  it('places every agent once, in depth order', () => {
    for (const { id } of AGENTS) expect(ITEMS.filter((item) => item.id === id)).toHaveLength(1)
    const depths = ITEMS.map((item) => item.depth)
    expect(depths).toEqual([...depths].sort((a, b) => a - b))
  })
})
