import type { Slot } from './palette'
import type { Run } from './pixels'

/** The colour of each visible face. Light is from the upper left, so `left` is lighter than `right`. */
export interface Faces {
  top: Slot
  left: Slot
  right: Slot
}

/**
 * A model is a function from a voxel to its material, or null for air. One
 * voxel is 2 px across and 2 px high, so a 32×16 ground tile is 8×8 voxels.
 * `x` runs down to the right, `y` down to the left, `z` up.
 */
export interface Model {
  from: readonly [number, number, number]
  to: readonly [number, number, number]
  at(x: number, y: number, z: number): Faces | null
}

/**
 * Projects a model into exact 2:1 isometric pixels with an ink silhouette.
 * Coordinates are relative to the ground point under voxel (0, 0, 0).
 */
export function renderModel({ from, to, at }: Model): Run[] {
  const voxels: { x: number; y: number; z: number; faces: Faces }[] = []
  for (let x = from[0]; x < to[0]; x++) {
    for (let y = from[1]; y < to[1]; y++) {
      for (let z = from[2]; z < to[2]; z++) {
        const faces = at(x, y, z)
        if (faces) voxels.push({ x, y, z, faces })
      }
    }
  }
  // Painter's order: nearer voxels (towards +x, +y, +z) overwrite farther ones.
  voxels.sort((a, b) => a.x + a.y + a.z - (b.x + b.y + b.z))

  const pixels = new Map<string, { x: number; y: number; slot: Slot }>()
  const put = (x: number, y: number, slot: Slot) => pixels.set(`${x},${y}`, { x, y, slot })
  for (const { x, y, z, faces } of voxels) {
    const sx = (x - y) * 2 - 2
    const sy = x + y - z * 2 - 2
    for (let col = 0; col < 4; col++) {
      put(sx + col, sy, faces.top)
      const side = col < 2 ? faces.left : faces.right
      put(sx + col, sy + 1, side)
      put(sx + col, sy + 2, side)
    }
  }

  const outline: { x: number; y: number; slot: Slot }[] = []
  for (const { x, y } of pixels.values()) {
    for (const [nx, ny] of [
      [x - 1, y],
      [x + 1, y],
      [x, y - 1],
      [x, y + 1],
    ] as const) {
      if (!pixels.has(`${nx},${ny}`)) outline.push({ x: nx, y: ny, slot: 'ink' })
    }
  }
  for (const { x, y, slot } of outline) put(x, y, slot)

  const sorted = [...pixels.values()].sort((a, b) => a.y - b.y || a.x - b.x)
  const runs: Run[] = []
  for (const pixel of sorted) {
    const last = runs.at(-1)
    if (last && last.y === pixel.y && last.x + last.w === pixel.x && last.slot === pixel.slot) last.w++
    else runs.push({ x: pixel.x, y: pixel.y, w: 1, slot: pixel.slot })
  }
  return runs
}
