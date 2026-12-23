/**
 * How a creature acts out what it does: its face, its movement and what flies
 * around it. Positions are relative to the top-left of the creature's box.
 */
import type { Face } from './drawCreature'
import { type Paint, type Run, toRuns } from './pixels'

export const ACT_FRAMES = 36
export const FRAME_MS = 80
/** The frame shown to people who don't want motion. */
export const STILL_FRAME = 12

const paints = { z: 'cream', g: 'gold', c: 'cream', w: 'waterLit', r: 'red' } as const

const EFFECTS = {
  zSmall: ['zzzz', '..z.', '.z..', 'zzzz'],
  zBig: ['zzzzz', '...z.', '..z..', '.z...', 'zzzzz'],
  // A coin seen turning: face on, angled, edge on, angled.
  coin0: ['.ggg.', 'gcggg', 'gcggg', 'ggggg', '.ggg.'],
  coin1: ['.g.', 'cgg', 'cgg', 'ggg', '.g.'],
  coin2: ['g', 'g', 'g', 'g', 'g'],
  coin3: ['.g.', 'ggc', 'ggc', 'ggg', '.g.'],
  drop: ['..w..', '..w..', '.www.', 'wcwww', 'wwwww', '.www.'],
  mark: ['rr', 'rr', 'rr', 'rr', '..', 'rr'],
  spark: ['.g.', 'ggg', '.g.'],
  puff0: ['.cc.', 'cccc', '.cc.'],
  puff1: ['.cc..c.', 'cccc...', '.cc..cc', '.....cc'],
  puff2: ['c....c.', '.......', '..c....', '.....c.'],
} as const satisfies Record<string, readonly string[]>

export type Effect = keyof typeof EFFECTS

export interface Part {
  effect: Effect
  x: number
  y: number
}

export interface Pose {
  face?: Face
  /** The creature's idle frame, where the act sets it. */
  idle?: number
  /** Pixels off the ground, and to the side. */
  lift: number
  jolt: number
  parts: Part[]
}

/** An effect with a dark rim, so that it reads against anything. */
export function effectRuns(effect: Effect): Run[] {
  const filled = new Map<string, { x: number; y: number; paint: Paint }>()
  for (const [y, row] of EFFECTS[effect].entries()) {
    for (let x = 0; x < row.length; x++) {
      const key = row.charAt(x)
      if (key !== '.') filled.set(`${x},${y}`, { x, y, paint: paints[key as keyof typeof paints] })
    }
  }
  const rim = new Map<string, { x: number; y: number; paint: Paint }>()
  for (const { x, y } of filled.values()) {
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const key = `${x + dx},${y + dy}`
        if (!filled.has(key)) rim.set(key, { x: x + dx, y: y + dy, paint: 'ink' })
      }
    }
  }
  return toRuns([...rim.values(), ...filled.values()])
}

/** Slow breaths, and a z that grows as it drifts away. */
export function resting(t: number): Pose {
  const parts = [0, 12, 24].flatMap((late): Part[] => {
    const age = (t + late) % ACT_FRAMES
    if (age > 27) return []
    const sway = [0, 1, 2, 1][Math.floor(age / 4) % 4] ?? 0
    return [{ effect: age < 12 ? 'zSmall' : 'zBig', x: 18 + Math.floor(age / 3) + sway, y: 4 - age }]
  })
  return { face: 'asleep', idle: t % 18 < 9 ? 0 : 4, lift: 0, jolt: 0, parts }
}

/** Frames the coin spends in the air. */
const FLIGHT = 18

export function buying(t: number): Pose {
  return { ...(t < FLIGHT ? {} : { face: 'happy' as const }), idle: 0, lift: t < 3 ? 2 : 0, jolt: 0, parts: [] }
}

/** The seller hops as the coin lands. */
export function selling(t: number): Pose {
  const after = t - FLIGHT
  const sparks: Part[] =
    after >= 0 && after < 9
      ? [
          [2, 0],
          [22, 3],
          [12, -6],
        ].map(([x = 0, y = 0]) => ({ effect: 'spark', x, y: y - after }))
      : []
  return {
    ...(after < 0 ? {} : { face: 'happy' as const }),
    idle: 0,
    lift: [0, 3, 5, 6, 5, 3, 0][after] ?? 0,
    jolt: 0,
    parts: sparks,
  }
}

/** The coin's arc from the buyer's box to the seller's. */
export function coin(t: number, from: { x: number; y: number }, to: { x: number; y: number }): Part[] {
  if (t >= FLIGHT) return []
  const along = t / FLIGHT
  return [
    {
      effect: `coin${(t % 4) as 0 | 1 | 2 | 3}`,
      x: Math.round(from.x + 12 + (to.x - from.x) * along),
      y: Math.round(from.y + 2 + (to.y - from.y) * along - Math.sin(along * Math.PI) * 24),
    },
  ]
}

/** A puff that fizzles, then a shudder. */
export function failing(t: number): Pose {
  const shaking = t >= 8 && t < 22
  const parts: Part[] = []
  if (t < 9)
    parts.push({ effect: `puff${Math.floor(t / 3) as 0 | 1 | 2}`, x: -8 - Math.floor(t / 2), y: 8 - Math.floor(t / 3) })
  if (shaking) parts.push({ effect: 'mark', x: 11, y: t < 11 ? -11 : -9 })
  if (t >= 14) parts.push({ effect: 'drop', x: 22, y: 3 + Math.floor((t - 14) / 3) })
  return {
    ...(t >= 8 ? { face: 'dizzy' as const } : {}),
    idle: t >= 22 ? 4 : 0,
    lift: 0,
    jolt: shaking ? (t % 2 === 0 ? -1 : 1) : 0,
    parts,
  }
}
