import { describe, expect, it } from 'vitest'
import {
  PARK_PROPS,
  PARK_TERRAIN,
  PARK_WALK,
  PLAZA_PROPS,
  PLAZA_TERRAIN,
  PLAZA_WALK,
  type Placement,
} from './landmarks'
import { ARCH } from './worldModels'

/** Voxels a prop fills at knee height that fall on a walk. */
function inTheWay(props: readonly Placement[], walk: readonly (readonly [number, number, number, number])[]) {
  return props.filter(([model, px, py]) =>
    walk.some(([x, y, width, depth]) => {
      const { from, to } = model
      for (let dx = Math.max(from[0], x - px); dx < Math.min(to[0], x - px + width); dx++) {
        for (let dy = Math.max(from[1], y - py); dy < Math.min(to[1], y - py + depth); dy++) {
          for (let z = 0; z < 5; z++) if (model.at(dx, dy, z)) return true
        }
      }
      return false
    }),
  )
}

describe.each([
  ['plaza', PLAZA_PROPS, PLAZA_WALK, PLAZA_TERRAIN],
  ['park', PARK_PROPS, PARK_WALK, PARK_TERRAIN],
] as const)('%s', (_, props, walk, terrain) => {
  it('keeps the walk clear', () => {
    expect(inTheWay(props, walk).map(([, x, y]) => [x, y])).toEqual([])
  })

  it('stands everything on the ground, or on water if placed there', () => {
    // The arched bridge starts on a bank and spans the water.
    const wrong = props
      .filter(([model]) => model !== ARCH)
      .filter(([, x, y, high = 1]) => (terrain[Math.floor(y / 8)]?.[Math.floor(x / 8)] === 'W') !== (high === 0))
    expect(wrong.map(([, x, y]) => [x, y])).toEqual([])
  })
})
