/** Shape models for the plaza and the park. See `solid.ts` for axes and scale. */
import type { Slot } from './palette'
import type { Faces, Model } from './solid'

const faces = (top: Slot, left: Slot, right: Slot): Faces => ({ top, left, right })
const flat = (slot: Slot) => faces(slot, slot, slot)

const PLASTER = faces('cream', 'cream', 'stoneLit')
const TIMBER = faces('woodLit', 'wood', 'earthDark')
const STONE = faces('stoneLit', 'stone', 'stoneDark')
const SLATE = faces('blue', 'waterDark', 'shade')
const TILE = faces('red', 'redDark', 'redDark')
const VERMILION = faces('red', 'red', 'redDark')
const GOLD = faces('gold', 'gold', 'woodLit')
const LEAF = faces('grass', 'grass', 'grassDark')
const LEAF_LIT = faces('grassLit', 'grass', 'grassDark')
const WATER = faces('water', 'water', 'waterDark')
const GLASS = flat('glow')

const within = (v: number, start: number, length: number) => v >= start && v < start + length

/** The plaza's landmark: a stone tower with a clock on both visible faces. */
export const CLOCK_TOWER: Model = {
  from: [-2, -2, 0],
  to: [15, 15, 52],
  at(x, y, z) {
    // Steep roof with a gilt finial.
    if (z >= 34) {
      const inset = Math.floor((z - 34) / 1.6)
      if (z < 46) return within(x, -1 + inset, 15 - inset * 2) && within(y, -1 + inset, 15 - inset * 2) ? SLATE : null
      return x === 6 && y === 6 && z < 51 ? GOLD : null
    }
    if (z >= 31) return within(x, -1, 15) && within(y, -1, 15) ? STONE : null
    if (z < 3) return within(x, -2, 17) && within(y, -2, 17) ? STONE : null
    if (!within(x, 0, 13) || !within(y, 0, 13)) return null
    // The faces are drawn on the two sides the viewer can see.
    const across = y === 12 ? x - 6 : x === 12 ? y - 6 : null
    if (across !== null) {
      const up = z - 24
      const r = Math.hypot(across, up)
      if (r <= 4.6) {
        if (r > 3.4) return GOLD
        return (across === 0 && up >= 0) || (up === 0 && across >= 0) ? flat('ink') : flat('cream')
      }
      if (Math.abs(across) <= 1 && within(z, 9, 6)) return GLASS
      if (y === 12 && Math.abs(across) <= 2 && z < 8) return TIMBER
    }
    return (x === 0 || x === 12) && (y === 0 || y === 12) ? STONE : PLASTER
  },
}

/** A two-storey café with a tiled roof and a striped awning. */
export const CAFE: Model = {
  from: [-2, -2, 0],
  to: [20, 18, 30],
  at(x, y, z) {
    const roof = 17 + Math.min(x + 2, 19 - x) / 1.3
    if (within(x, -2, 22) && within(y, -1, 16) && z <= roof && z > roof - 2) return TILE
    if (within(x, 1, 16) && within(y, 14, 4) && z === 9 - Math.floor((y - 14) / 2)) {
      return Math.floor(x / 2) % 2 === 0 ? faces('grass', 'grass', 'grassDark') : PLASTER
    }
    if (!within(x, 0, 18) || !within(y, 0, 14) || z > roof) return null
    if (y === 13) {
      if (within(z, 12, 4) && (within(x, 3, 3) || within(x, 12, 3))) return GLASS
      if (within(x, 2, 8) && within(z, 2, 5)) return x === 6 ? TIMBER : GLASS
      if (within(x, 12, 4) && z < 7) return TIMBER
    }
    if (x === 17 && within(y, 4, 4) && (within(z, 3, 4) || within(z, 12, 4))) return GLASS
    if (z < 2) return STONE
    if (z === 10 || ((x === 0 || x === 17) && (y === 0 || y === 13))) return TIMBER
    return PLASTER
  },
}

/** A round table under a parasol, with two stools. */
export function parasol(colour: 'red' | 'blue'): Model {
  const dark = { red: 'redDark', blue: 'waterDark' } as const
  return {
    from: [-6, -6, 0],
    to: [7, 7, 18],
    at(x, y, z) {
      const r = Math.hypot(x, y)
      if (r <= 6.2 && z === 15 - Math.floor(r / 2.4)) {
        return Math.floor((Math.atan2(y, x) / Math.PI + 1) * 4) % 2 === 0
          ? faces(colour, colour, dark[colour])
          : PLASTER
      }
      if (x === 0 && y === 0 && z < 15) return TIMBER
      if (z === 5 && r <= 3) return TIMBER
      return z < 3 && ((Math.abs(x) === 5 && y === 0) || (x === 0 && Math.abs(y) === 5)) ? TIMBER : null
    },
  }
}

/** A gilt creature on a plinth: the island's founder. */
export const STATUE: Model = {
  from: [-5, -5, 0],
  to: [6, 6, 24],
  at(x, y, z) {
    const square = Math.max(Math.abs(x), Math.abs(y))
    if (z < 2) return square <= 5 ? STONE : null
    if (z < 8) return square <= 3 ? STONE : null
    const body = Math.hypot(x, y, (z - 12) * 1.1) <= 4.6
    // Eyes on the face the viewer sees, toward +y.
    if (body && (x === -2 || x === 1) && (z === 13 || z === 14) && !(Math.hypot(x, y + 1, (z - 12) * 1.1) <= 4.6)) {
      return flat('ink')
    }
    const ear = (x === -3 || x === 3) && y === 0 && z >= 15 && z < 20
    return body || ear ? GOLD : null
  },
}

export const NOTICE_BOARD: Model = {
  from: [0, -1, 0],
  to: [14, 3, 17],
  at(x, y, z) {
    if ((x === 1 || x === 12) && y === 0 && z < 14) return TIMBER
    if (y === 1 && within(x, 1, 12) && within(z, 6, 8)) {
      if (x === 1 || x === 12 || z === 6 || z === 13) return TIMBER
      return (within(x, 3, 3) || within(x, 8, 3)) && within(z, 8, 4) ? PLASTER : faces('wood', 'earthDark', 'earthDark')
    }
    return z === 15 && within(x, 0, 14) && within(y, -1, 4) ? TILE : null
  },
}

/** A clipped hedge running along x. */
export const HEDGE: Model = {
  from: [0, 0, 0],
  to: [12, 3, 5],
  at: (x, y, z) => ((x * 5 + y * 3 + z * 7) % 6 === 0 ? LEAF_LIT : LEAF),
}

/** An open-fronted tea house on a raised deck, under a wide tiled roof. */
export const TEA_HOUSE: Model = {
  from: [-4, -4, 0],
  to: [24, 22, 26],
  at(x, y, z) {
    if (z >= 13) {
      const rise = z - 13
      const inside = within(x, -4 + rise, 28 - rise * 2) && within(y, -4 + rise, 26 - rise * 2)
      if (!inside || rise > 9) return null
      const edge = x === -4 + rise || y === -4 + rise || x === 23 - rise || y === 21 - rise
      // A gilt knob in place of a flat top.
      if (rise === 9 && Math.hypot(x - 10, y - 9) <= 2) return GOLD
      return edge ? faces('blue', 'waterDark', 'shade') : SLATE
    }
    if (z < 2) return within(x, -2, 24) && within(y, -2, 22) ? TIMBER : null
    if (!within(x, 0, 20) || !within(y, 0, 18)) return null
    const post = (x % 19 === 0 || x === 9) && (y === 17 || y === 0)
    if (post) return VERMILION
    if (x === 0 || y === 0) return PLASTER
    if (y === 17 && z === 12) return TIMBER
    // Paper screens behind the open front.
    if (y === 6 && within(x, 2, 16)) return x % 4 === 0 || z === 7 ? TIMBER : GLASS
    return x === 19 && within(y, 1, 8) ? PLASTER : null
  },
}

export const STONE_LANTERN: Model = {
  from: [-2, -2, 0],
  to: [3, 3, 13],
  at(x, y, z) {
    const square = Math.max(Math.abs(x), Math.abs(y))
    if (z < 2) return square <= 1 ? STONE : null
    if (z < 6) return square === 0 ? STONE : null
    if (z === 6) return square <= 1 ? STONE : null
    if (z < 9) return square <= 1 ? (x === 1 || y === 1 ? GLASS : STONE) : null
    if (z === 9) return square <= 2 ? STONE : null
    return (z === 10 && square <= 1) || (z === 11 && square === 0) ? STONE : null
  },
}

export const LILY_PADS: Model = {
  from: [0, 0, 0],
  to: [14, 12, 2],
  at(x, y, z) {
    const pad = [
      [3, 3],
      [10, 5],
      [5, 9],
    ].find(([px = 0, py = 0]) => Math.hypot(x - px, y - py) <= 2.4)
    if (!pad) return null
    if (z === 0) return LEAF_LIT
    return x === pad[0] && y === pad[1] && pad[0] !== 10 ? flat('blossom') : null
  },
}

export const KOI: Model = {
  from: [0, 0, 0],
  to: [12, 12, 1],
  at(x, y) {
    const fish = (fx: number, fy: number) => y === fy && within(x, fx, 4)
    if (fish(1, 2)) return flat(x === 2 ? 'cream' : 'red')
    if (fish(6, 8)) return flat(x === 8 ? 'cream' : 'gold')
    return null
  },
}

/** A garden stone, taller than the wild ones. */
export const GARDEN_ROCK: Model = {
  from: [-4, -4, 0],
  to: [10, 6, 9],
  at(x, y, z) {
    const big = Math.hypot(x, y, z * 0.7) <= 4
    const small = Math.hypot(x - 6, y - 2, z) <= 2.6
    return big || small ? STONE : null
  },
}

/** A low red rail running along x. */
export const RAIL: Model = {
  from: [0, 0, 0],
  to: [16, 2, 7],
  at(x, y, z) {
    if (y !== 0) return null
    if (x % 7 === 1) return z < 6 ? VERMILION : null
    return z === 4 ? VERMILION : null
  },
}

/** A stone basin fed by a bamboo spout. */
export const BASIN: Model = {
  from: [-4, -4, 0],
  to: [5, 5, 10],
  at(x, y, z) {
    const r = Math.hypot(x, y)
    if (z < 4 && r <= 4.2) return r > 2.6 ? STONE : z < 2 ? WATER : null
    if (x === -4 && y === 0 && z < 8) return TIMBER
    return z === 7 && y === 0 && within(x, -4, 4) ? TIMBER : null
  },
}
