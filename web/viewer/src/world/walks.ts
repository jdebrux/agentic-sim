/** Turns where agents should be into where they are while they walk there. */
import type { Point } from './walk'

/** Milliseconds per voxel, within limits: short hops stay visible and long walks end soon. */
const PACE = 15
const SHORTEST = 300
const LONGEST = 3000

export type Route = (from: Point, to: Point) => Point[] | undefined

interface Walk {
  points: readonly Point[]
  start: number
  duration: number
}

const between = (a: Point, b: Point) => Math.abs(b.x - a.x) + Math.abs(b.y - a.y)

function along({ points, start, duration }: Walk, now: number): Point {
  const last = points.at(-1) as Point
  if (now >= start + duration) return last
  const lengths = points.slice(1).map((to, i) => between(points[i] as Point, to))
  let left = (Math.max(0, now - start) / duration) * lengths.reduce((sum, length) => sum + length, 0)
  for (const [i, length] of lengths.entries()) {
    const from = points[i] as Point
    const to = points[i + 1] as Point
    if (left <= length) {
      const t = length === 0 ? 0 : left / length
      return { x: Math.round(from.x + (to.x - from.x) * t), y: Math.round(from.y + (to.y - from.y) * t) }
    }
    left -= length
  }
  return last
}

/**
 * Remembers each agent's walk. An agent seen for the first time is simply
 * there. One sent elsewhere mid-walk turns from where it is.
 */
export function createWalks(route: Route, still: boolean) {
  const walks = new Map<string, Walk>()

  const walkTo = (id: string, to: Point, now: number): Point => {
    const walk = walks.get(id)
    const goal = walk?.points.at(-1)
    if (walk && goal?.x === to.x && goal.y === to.y) return along(walk, now)

    if (!walk || still) {
      walks.set(id, { points: [to], start: now, duration: 0 })
      return to
    }
    const from = along(walk, now)
    const points = route(from, to) ?? [from, to]
    const length = points.slice(1).reduce((sum, point, i) => sum + between(points[i] as Point, point), 0)
    walks.set(id, { points, start: now, duration: Math.max(SHORTEST, Math.min(LONGEST, length * PACE)) })
    return from
  }
  /** Where an agent was last sent. */
  walkTo.goal = (id: string): Point | undefined => walks.get(id)?.points.at(-1)
  walkTo.walking = (id: string, now: number): boolean => {
    const walk = walks.get(id)
    return walk !== undefined && now < walk.start + walk.duration
  }
  return walkTo
}
