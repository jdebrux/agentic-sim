import type { Faces, Model } from './solid'

const PLASTER: Faces = { top: 'cream', left: 'cream', right: 'stoneLit' }
const TIMBER: Faces = { top: 'woodLit', left: 'wood', right: 'earthDark' }
const STONE: Faces = { top: 'stoneLit', left: 'stone', right: 'stoneDark' }
const TILE: Faces = { top: 'red', left: 'redDark', right: 'redDark' }
const RIDGE: Faces = { top: 'gold', left: 'redDark', right: 'redDark' }
const GLASS: Faces = { top: 'glow', left: 'glow', right: 'glow' }
const SIGN: Faces = { top: 'gold', left: 'gold', right: 'woodLit' }

/** Footprint in voxels: 3×2 ground tiles. */
export const INN_SIZE = { width: 24, depth: 16, wall: 19 } as const
const { width: W, depth: D, wall: H } = INN_SIZE

const within = (v: number, start: number, length: number) => v >= start && v < start + length

/** A window: two panes between a timber sill and lintel. `u` runs along the wall. */
function window(u: number, z: number, at: number, sill: number): Faces | null {
  if (!within(u, at, 5) || !within(z, sill - 1, 6)) return null
  return z === sill - 1 || z === sill + 4 || u === at + 2 ? TIMBER : GLASS
}

/** The front wall, facing down-left: door, five windows, timber framing. */
function front(x: number, z: number): Faces {
  if (within(x, 9, 6) && z < 10) {
    if (x === 9 || x === 14 || z === 9) return STONE
    return x === 13 && z === 4 ? SIGN : TIMBER
  }
  const opening = window(x, z, 3, 3) ?? window(x, z, 17, 3)
  if (opening) return opening
  return window(x, z, 3, 12) ?? window(x, z, 10, 12) ?? window(x, z, 17, 12) ?? frame(x, W, z)
}

/** The gable end, facing down-right. */
function end(y: number, z: number): Faces {
  return window(y, z, 6, 3) ?? window(y, z, 3, 12) ?? window(y, z, 9, 12) ?? frame(y, D, z)
}

function frame(u: number, length: number, z: number): Faces {
  if (z < 2) return STONE
  if (u === 0 || u === length - 1 || z === 9 || z >= H - 1) return TIMBER
  return PLASTER
}

/** Height of the roof surface above the ground at depth `y`; eaves overhang by two voxels. */
const roofAt = (y: number) => H - 2 + Math.min(y + 2, D + 1 - y)

export const INN: Model = {
  from: [-2, -2, 0],
  to: [W + 2, D + 3, H + 20],
  at(x, y, z) {
    // Chimney, standing through the back slope.
    if (within(x, 17, 3) && within(y, 3, 3) && z >= H && z < H + 14) return z >= H + 12 ? TIMBER : STONE

    if (within(x, -2, W + 4) && within(y, -2, D + 4)) {
      const roof = roofAt(y)
      if (z <= roof && z > roof - 2) return y === D / 2 - 1 || y === D / 2 ? RIDGE : TILE
    }

    // Hanging sign beside the door.
    if (within(x, 15, 1) && within(y, D, 3) && z === 9) return TIMBER
    if (within(x, 15, 1) && within(y, D + 1, 2) && within(z, 6, 3)) return SIGN

    if (!within(x, 0, W) || !within(y, 0, D) || z > roofAt(y)) return null
    // Above the eaves only the gable ends are visible.
    if (x === W - 1) return z < H ? end(y, z) : PLASTER
    if (y === D - 1 && z < H) return front(x, z)
    return PLASTER
  },
}
