/** Scenery found outside the landmarks. */
import type { Faces, Model } from '../art/solid'

const TRUNK: Faces = { top: 'wood', left: 'earthDark', right: 'earthDark' }
const NEEDLE: Faces = { top: 'grassDark', left: 'grassDark', right: 'shade' }
const NEEDLE_LIT: Faces = { top: 'grass', left: 'grassDark', right: 'shade' }
const STONE: Faces = { top: 'stoneLit', left: 'stone', right: 'stoneDark' }

export const PINE: Model = {
  from: [-5, -5, 0],
  to: [6, 6, 24],
  at(x, y, z) {
    if (x === 0 && y === 0 && z < 5) return TRUNK
    if (z < 4) return null
    // Three stacked skirts, each narrowing upwards.
    const radius = 4.8 - (z - 4) * 0.16 - ((z - 4) % 5) * 0.5
    if (Math.hypot(x, y) > radius) return null
    return (z - 4) % 5 === 0 ? NEEDLE_LIT : NEEDLE
  },
}

export const ROCK: Model = {
  from: [-4, -4, 0],
  to: [5, 5, 6],
  at(x, y, z) {
    return Math.hypot(x, y * 1.3, z * 1.6) <= 4 ? STONE : null
  },
}

/** Loose clumps of wild flowers. */
export const WILDFLOWERS: Model = {
  from: [0, 0, 0],
  to: [8, 8, 3],
  at(x, y, z) {
    const bloom = (x * 5 + y * 3) % 11
    if (bloom > 2 || (x + y * 2) % 3 === 0) return null
    if (z === 0) return NEEDLE_LIT
    const petal = (['blossom', 'gold', 'cream'] as const)[bloom] ?? 'gold'
    return z === 1 ? { top: petal, left: petal, right: petal } : null
  },
}
