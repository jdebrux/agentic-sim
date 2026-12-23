/** Shape models for the market square. See `solid.ts` for axes and scale. */
import type { Slot } from './palette'
import type { Faces, Model } from './solid'

const faces = (top: Slot, left: Slot, right: Slot): Faces => ({ top, left, right })
const flat = (slot: Slot) => faces(slot, slot, slot)

const PLASTER = faces('cream', 'cream', 'stoneLit')
const TIMBER = faces('woodLit', 'wood', 'earthDark')
const STONE = faces('stoneLit', 'stone', 'stoneDark')
const SLATE = faces('blue', 'waterDark', 'shade')
const SLATE_RIDGE = faces('waterLit', 'waterDark', 'shade')
const GLASS = flat('glow')
const LEAF = faces('grass', 'grass', 'grassDark')
const LEAF_LIT = faces('grassLit', 'grass', 'grassDark')
const WATER = faces('water', 'water', 'waterDark')
const SPRAY = faces('waterLit', 'waterLit', 'water')
const CLOTH = { red: faces('red', 'red', 'redDark'), blue: faces('blue', 'blue', 'waterDark') }
const CREAM_CLOTH = faces('cream', 'cream', 'stoneLit')

const within = (v: number, start: number, length: number) => v >= start && v < start + length

/** A shop with a slate roof, a lit display window and a striped awning. */
export const SHOP: Model = {
  from: [-2, -2, 0],
  to: [18, 18, 26],
  at(x, y, z) {
    const roof = 11 + Math.min(y + 2, 15 - y)
    if (within(x, -1, 18) && within(y, -2, 18) && z <= roof && z > roof - 2) {
      return y === 6 || y === 7 ? SLATE_RIDGE : SLATE
    }
    // Awning over the front, stepping down and out.
    if (within(x, 1, 14) && within(y, 14, 4) && z === 9 - Math.floor((y - 14) / 2)) {
      return Math.floor(x / 2) % 2 === 0 ? CLOTH.red : CREAM_CLOTH
    }
    if (!within(x, 0, 16) || !within(y, 0, 14) || z > roof) return null
    if (y === 13 && z < 12) {
      if (within(x, 2, 7) && within(z, 2, 5)) return x === 5 || z === 6 ? TIMBER : GLASS
      if (within(x, 10, 5) && z < 8) return x === 10 || x === 14 || z === 7 ? STONE : TIMBER
    }
    if (x === 15 && within(y, 4, 5) && within(z, 3, 5)) return y === 6 ? TIMBER : GLASS
    if (z < 2) return STONE
    if ((x === 0 || x === 15) && (y === 0 || y === 13)) return TIMBER
    if (x === 15 && (y === 13 || z === 11)) return TIMBER
    return PLASTER
  },
}

/** An open market stall: counter, goods, four posts and a striped canopy. */
export function stall(colour: keyof typeof CLOTH): Model {
  const goods = [
    faces('gold', 'gold', 'woodLit'),
    faces('red', 'red', 'redDark'),
    faces('grassLit', 'grass', 'grassDark'),
  ]
  return {
    from: [-1, -1, 0],
    to: [13, 10, 16],
    at(x, y, z) {
      if (within(x, -1, 14) && within(y, -1, 10) && z === 13 - Math.floor((y + 1) / 3)) {
        return Math.floor((x + 1) / 2) % 2 === 0 ? CLOTH[colour] : CREAM_CLOTH
      }
      if ((x === 0 || x === 11) && (y === 0 || y === 7) && z < 12) return TIMBER
      if (within(x, 0, 12) && within(y, 5, 3)) {
        if (z < 4) return TIMBER
        if (z === 4 && x % 3 !== 2) return goods[Math.floor(x / 3) % goods.length] ?? null
      }
      return null
    },
  }
}

/** A two-tier round fountain. */
export const FOUNTAIN: Model = {
  from: [0, 0, 0],
  to: [15, 15, 15],
  at(x, y, z) {
    const r = Math.hypot(x - 7, y - 7)
    if (r <= 7.3 && z < 3) {
      if (r > 5.6) return STONE
      return z < 2 ? WATER : null
    }
    if (r <= 1.5 && z < 9) return STONE
    if (r <= 3.6 && z === 8) return STONE
    if (r <= 2.6 && z === 9) return WATER
    if (r < 1 && within(z, 10, 3)) return SPRAY
    // Water falling from the upper bowl.
    if (within(z, 3, 5) && ((x === 7 && (y === 3 || y === 11)) || (y === 7 && (x === 3 || x === 11)))) return SPRAY
    return null
  },
}

export const TREE_MODEL: Model = {
  from: [-6, -6, 0],
  to: [7, 7, 22],
  at(x, y, z) {
    if (Math.abs(x) <= 1 && Math.abs(y) <= 1 && z < 8) return TIMBER
    const r = Math.hypot(x, y, (z - 13) * 1.1)
    if (r > 6.2) return null
    // A repeatable speckle so the crown reads as leaves.
    return (x * 5 + y * 3 + z * 7) % 6 === 0 ? LEAF_LIT : LEAF
  },
}

export const BARREL: Model = {
  from: [0, 0, 0],
  to: [5, 5, 6],
  at(x, y, z) {
    if (Math.hypot(x - 2, y - 2) > 2.3) return null
    return z === 1 || z === 4 ? faces('stone', 'stoneDark', 'shade') : TIMBER
  },
}

export const CRATE: Model = {
  from: [0, 0, 0],
  to: [5, 5, 5],
  at(x, y, z) {
    const edge = [x === 0 || x === 4, y === 0 || y === 4, z === 0 || z === 4].filter(Boolean).length
    return edge >= 2 ? faces('wood', 'earthDark', 'earthDark') : faces('woodLit', 'woodLit', 'wood')
  },
}

/** A small moored sailing boat, bow towards +y. */
export const BOAT: Model = {
  from: [0, 0, 0],
  to: [9, 19, 22],
  at(x, y, z) {
    const half = y < 3 ? 2 + y : y > 12 ? Math.max(0, 4 - Math.floor((y - 12) / 1.5)) : 4
    const off = Math.abs(x - 4)
    if (z < 3 && off <= half) {
      if (z === 2) return off === half || y === 0 ? faces('red', 'red', 'redDark') : null
      return TIMBER
    }
    if (x === 4 && y === 8 && z < 20) return TIMBER
    if (x === 4 && within(y, 9, 7) && z >= 6 && z < 19 - (y - 9) * 2) return CREAM_CLOTH
    return null
  },
}

/** A plank pier standing on posts over the water, with a wider head at the far end. */
export const PIER: Model = {
  from: [0, 0, 0],
  to: [30, 26, 8],
  at(x, y, z) {
    const walk = within(x, 9, 9) && y < 20
    const head = y >= 18 && y < 26
    if (!walk && !head) return null
    const edge = head ? x === 0 || x === 14 || x === 29 : x === 9 || x === 17
    const post = edge && (y % 8 === 1 || y === 25)
    if (post) return z === 6 ? faces('stoneLit', 'earthDark', 'shade') : z < 6 ? TIMBER : null
    if (z !== 3) return null
    return (head ? x : y) % 3 === 0 ? faces('wood', 'earthDark', 'earthDark') : TIMBER
  },
}

export const ROWBOAT: Model = {
  from: [0, 0, 0],
  to: [7, 12, 4],
  at(x, y, z) {
    const half = y < 2 ? 1 + y : y > 8 ? 11 - y : 3
    const off = Math.abs(x - 3)
    if (off > half || z > 2) return null
    if (z === 0 || off === half || y === 0 || y === 11) return TIMBER
    return y === 4 || y === 8 ? faces('woodLit', 'wood', 'wood') : null
  },
}

export const LAMP_POST: Model = {
  from: [-1, -1, 0],
  to: [3, 3, 16],
  at(x, y, z) {
    const iron = faces('stone', 'shade', 'ink')
    const head = within(x, 0, 2) && within(y, 0, 2)
    if (z === 0) return head ? STONE : null
    if (z < 9) return x === 0 && y === 0 ? iron : null
    if (z < 12) return head ? GLASS : null
    const brass = faces('gold', 'woodLit', 'wood')
    if (z === 12) return within(x, -1, 4) && within(y, -1, 4) ? brass : null
    return z === 13 && head ? brass : null
  },
}

export const WELL: Model = {
  from: [-2, -2, 0],
  to: [13, 13, 24],
  at(x, y, z) {
    const r = Math.hypot(x - 5, y - 5)
    if (z < 5 && r <= 5.3) return r > 3.4 ? STONE : z < 2 ? WATER : null
    if ((x === 0 || x === 10) && y === 5 && z < 15) return TIMBER
    const roof = 14 + Math.min(y + 1, 11 - y) / 1.5
    if (within(x, -1, 13) && within(y, -1, 13) && z <= roof && z > roof - 2) return SLATE
    return null
  },
}

/** A handcart loaded with produce. */
export const CART: Model = {
  from: [0, -1, 0],
  to: [18, 10, 12],
  at(x, y, z) {
    if ((y === -1 || y === 8) && Math.hypot(x - 8, z - 2.5) <= 3) return faces('stone', 'earthDark', 'shade')
    if (within(x, 2, 12) && within(y, 0, 8)) {
      if (within(z, 3, 4)) return z === 6 && x > 2 && x < 13 && y > 0 && y < 7 ? null : TIMBER
      if (z === 6) return (x + y) % 3 === 0 ? faces('red', 'red', 'redDark') : faces('gold', 'gold', 'woodLit')
    }
    return x >= 14 && (y === 1 || y === 6) && z === 4 ? TIMBER : null
  },
}

export const BENCH: Model = {
  from: [0, 0, 0],
  to: [14, 5, 9],
  at(x, y, z) {
    if (z < 3) return (x === 1 || x === 12) && (y === 1 || y === 4) ? TIMBER : null
    if (z === 3) return TIMBER
    return y === 0 && (z === 6 || z === 7 || ((x === 1 || x === 12) && z < 6)) ? TIMBER : null
  },
}

export const FLOWER_BED: Model = {
  from: [0, 0, 0],
  to: [10, 6, 6],
  at(x, y, z) {
    if (z < 2) return x === 0 || x === 9 || y === 0 || y === 5 ? STONE : faces('earth', 'earth', 'earthDark')
    if (x === 0 || x === 9 || y === 0 || y === 5) return null
    const bloom = (x * 3 + y * 5) % 7
    if (z === 2) return LEAF
    if (z === 3 && bloom < 3) return flat((['blossom', 'gold', 'red'] as const)[bloom] ?? 'gold')
    return null
  },
}

export const BUSH: Model = {
  from: [-4, -4, 0],
  to: [5, 5, 8],
  at(x, y, z) {
    if (Math.hypot(x, y, z - 1) > 4.6) return null
    return (x * 5 + y * 3 + z * 7) % 5 === 0 ? LEAF_LIT : LEAF
  },
}

export const SACKS: Model = {
  from: [0, 0, 0],
  to: [10, 8, 8],
  at(x, y, z) {
    const sack = (cx: number, cy: number, height: number) =>
      Math.hypot(x - cx, y - cy, ((z - 1) * 2.6) / height) <= 2.6 || (x === cx && y === cy && z === height)
    return sack(2, 2, 5) || sack(7, 3, 4) || sack(4, 5, 4) ? faces('stoneLit', 'earthLit', 'earth') : null
  },
}

export const SIGNPOST: Model = {
  from: [-5, -1, 0],
  to: [7, 2, 17],
  at(x, y, z) {
    if (x === 0 && y === 0 && z < 16) return TIMBER
    if (y === 1 && ((within(x, 0, 7) && within(z, 12, 3)) || (within(x, -5, 7) && within(z, 8, 3)))) {
      return faces('gold', 'woodLit', 'wood')
    }
    return null
  },
}
