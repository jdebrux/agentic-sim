/** Rough models for the world layout: bridges, and massing for the plaza and park. */
import type { Faces, Model } from './solid'

const TIMBER: Faces = { top: 'woodLit', left: 'wood', right: 'earthDark' }
const DARK: Faces = { top: 'wood', left: 'earthDark', right: 'earthDark' }
const VERMILION: Faces = { top: 'red', left: 'red', right: 'redDark' }
const PLASTER: Faces = { top: 'cream', left: 'cream', right: 'stoneLit' }
const ROOF: Faces = { top: 'red', left: 'redDark', right: 'redDark' }
const GOLD: Faces = { top: 'gold', left: 'gold', right: 'woodLit' }
const BLOSSOM: Faces = { top: 'blossom', left: 'blossom', right: 'blossomDark' }
const PETAL: Faces = { top: 'cream', left: 'cream', right: 'blossom' }

export const BRIDGE_WIDTH = 8

/**
 * Half of a rope bridge running along one axis. The deck and far rail are drawn
 * before walkers, the near rail after them.
 */
export function bridge(length: number, axis: 'x' | 'y', part: 'deck' | 'rail'): Model {
  const along = axis === 'x' ? length : BRIDGE_WIDTH
  const across = axis === 'x' ? BRIDGE_WIDTH : length
  return {
    from: [0, 0, 0],
    to: [along, across, 10],
    at(x, y, z) {
      const [d, side] = axis === 'x' ? [x, y] : [y, x]
      const railSide = part === 'deck' ? 0 : BRIDGE_WIDTH - 1
      if (part === 'deck' && z === 3) return d % 3 === 0 ? DARK : TIMBER
      if (side !== railSide) return null
      const post = d % 10 === 1 || d === length - 1
      if (post) return z >= 4 && z < 6 ? DARK : null
      return z === 5 ? DARK : null
    },
  }
}

export const BLOSSOM_TREE: Model = {
  from: [-8, -8, 0],
  to: [9, 9, 22],
  at(x, y, z) {
    if (Math.abs(x) <= 1 && Math.abs(y) <= 1 && z < 9) return DARK
    // Overlapping puffs give a lumpy crown with shade between them.
    const puff = PUFFS.some(([px, py, pz, r]) => Math.hypot(x - px, y - py, (z - pz) * 1.2) <= r)
    if (!puff) return null
    return (x * 5 + y * 3 + z * 7) % 6 === 0 ? PETAL : BLOSSOM
  },
}

/** Centre and radius of each puff of blossom. */
const PUFFS = [
  [0, 0, 14, 5],
  [-4, 1, 11, 3.5],
  [4, -1, 11, 3.5],
  [1, 4, 11, 3.5],
  [-1, -4, 12, 3.5],
] as const

/** A gate spanning a path that runs along y. */
export const TORII: Model = {
  from: [-3, 0, 0],
  to: [21, 3, 24],
  at(x, y, z) {
    const post = (x >= 0 && x < 2) || (x >= 16 && x < 18)
    if (y === 1 && post && z < 18) return VERMILION
    if (y === 1 && x >= 0 && x < 18 && z === 14) return VERMILION
    if (x >= -3 && x < 21 && z === 18) return VERMILION
    return x >= -3 && x < 21 && z === 19 ? DARK : null
  },
}

const TIERS = [
  { base: 0, body: 5, roof: 8 },
  { base: 8, body: 4, roof: 6 },
  { base: 15, body: 3, roof: 5 },
]

export const PAGODA: Model = {
  from: [-1, -1, 0],
  to: [15, 15, 28],
  at(x, y, z) {
    const spread = Math.max(Math.abs(x - 7), Math.abs(y - 7))
    for (const { base, body, roof } of TIERS) {
      const eave = base + (base === 0 ? 6 : 5)
      if (z >= base && z < eave && spread <= body)
        return z === base + 2 && spread === body && (x + y) % 3 === 0
          ? { top: 'glow', left: 'glow', right: 'glow' }
          : PLASTER
      if (z >= eave && z < eave + 2 && spread <= roof - (z - eave)) return ROOF
    }
    return z >= 22 && z < 26 && spread === 0 ? GOLD : null
  },
}

/** A red arched footbridge along x. */
export const ARCH: Model = {
  from: [0, 0, 0],
  to: [28, 8, 14],
  at(x, y, z) {
    const rise = Math.round(3 + 3 * Math.sin((Math.PI * x) / 27))
    if (z === rise) return x % 3 === 0 ? DARK : TIMBER
    if (y !== 0 && y !== 7) return null
    if (z === rise + 3) return VERMILION
    return x % 9 === 0 && z > rise && z < rise + 3 ? VERMILION : null
  },
}
