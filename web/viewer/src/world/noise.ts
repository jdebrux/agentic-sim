/** Seeded, repeatable noise. Results MUST NOT depend on Math.random: replays have to match. */

/** A number in [0, 1) fixed by the seed and a grid point. */
export function random(seed: number, x: number, y: number): number {
  let h = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(x, 0x27d4eb2d) ^ Math.imul(y, 0x165667b1)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  return ((h ^ (h >>> 15)) >>> 0) / 0x100000000
}

const smooth = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

function valueNoise(seed: number, x: number, y: number): number {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const tx = smooth(x - ix)
  const ty = smooth(y - iy)
  return lerp(
    lerp(random(seed, ix, iy), random(seed, ix + 1, iy), tx),
    lerp(random(seed, ix, iy + 1), random(seed, ix + 1, iy + 1), tx),
    ty,
  )
}

/** Three octaves of value noise in [0, 1). */
export const noise = (seed: number, x: number, y: number) =>
  (valueNoise(seed, x, y) * 4 + valueNoise(seed + 1, x * 2, y * 2) * 2 + valueNoise(seed + 2, x * 4, y * 4)) / 7
