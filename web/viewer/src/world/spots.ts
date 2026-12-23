/** Where creatures can stand in plain sight in each landmark, in voxels from its top-left tile. */
import type { Landmark } from './generate'

export type Spot = readonly [number, number]

export const SPOTS: Record<Landmark['id'], readonly Spot[]> = {
  market: [
    [44, 44],
    [50, 38],
    [38, 50],
    [54, 48],
    [48, 54],
    [30, 42],
    [44, 28],
    [56, 32],
  ],
  plaza: [
    [30, 28],
    [40, 38],
    [20, 34],
    [32, 46],
    [50, 22],
    [10, 34],
    [58, 30],
    [8, 54],
  ],
  park: [
    [48, 56],
    [58, 56],
    [22, 44],
    [44, 66],
    [32, 64],
    [54, 66],
    [68, 58],
    [18, 34],
  ],
}

/** The nth creature at a landmark. Past the last spot they double up, shifted so none hides another. */
export function spotAt(id: Landmark['id'], n: number): Spot {
  const spots = SPOTS[id]
  const [x, y] = spots[n % spots.length] as Spot
  const round = Math.floor(n / spots.length)
  return [x + round * 3, y - round]
}
