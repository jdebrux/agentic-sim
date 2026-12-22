/** Who stands where, according to a run's latest snapshot. */
import type { RunLog } from '../api/runLog'
import type { Landmark } from './generate'

export interface Placed {
  id: string
  name: string
  /** Declared model, or empty. It picks the creature. */
  model: string
  location: string
  connected: boolean
  landmark: Landmark['id']
  /** Position among the creatures at the same landmark. */
  place: number
  /** Name of a location the island has no landmark for. */
  sign?: string
}

const LANDMARK_OF: ReadonlyMap<string, Landmark['id']> = new Map([
  ['loc_default', 'plaza'],
  ['loc_market', 'market'],
  ['loc_park', 'park'],
])

export function placeAgents({ info, snapshots }: RunLog): Placed[] {
  if (!info) return []
  const snapshot = snapshots.at(-1)
  const profiles = new Map(info.agents.map((agent) => [agent.id, agent]))
  const names = new Map((snapshot?.locations ?? info.locations).map((location) => [location.id, location.name]))
  const taken = new Map<Landmark['id'], number>()

  return [...(snapshot?.agents ?? info.agents)]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(({ id, name, location }) => {
      const known = LANDMARK_OF.get(location)
      // Runs may define their own locations. Those creatures wait at the plaza.
      const landmark = known ?? 'plaza'
      const place = taken.get(landmark) ?? 0
      taken.set(landmark, place + 1)
      const profile = profiles.get(id)
      return {
        id,
        name,
        model: profile?.model ?? '',
        location,
        connected: profile?.connected ?? false,
        landmark,
        place,
        ...(known ? {} : { sign: names.get(location) || location }),
      }
    })
}
