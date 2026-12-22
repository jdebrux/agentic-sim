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

// Runs may define their own locations. Those creatures wait at the plaza.
const landmarkOf = (location: string) => LANDMARK_OF.get(location) ?? 'plaza'

interface Standing {
  landmark: Landmark['id']
  place: number
}

/**
 * Gives each agent a place at its landmark, over the whole run. An agent keeps
 * its place while it stays, so that others coming and going don't move it.
 */
function places(frames: readonly (readonly { id: string; location: string }[])[]): ReadonlyMap<string, Standing> {
  const standing = new Map<string, Standing>()
  for (const frame of frames) {
    const moved = frame.filter(({ id, location }) => standing.get(id)?.landmark !== landmarkOf(location))
    for (const { id } of moved) standing.delete(id)
    for (const { id, location } of [...moved].sort((a, b) => a.id.localeCompare(b.id))) {
      const landmark = landmarkOf(location)
      const taken = new Set([...standing.values()].filter((s) => s.landmark === landmark).map((s) => s.place))
      let place = 0
      while (taken.has(place)) place++
      standing.set(id, { landmark, place })
    }
  }
  return standing
}

export function placeAgents({ info, snapshots }: RunLog): Placed[] {
  if (!info) return []
  const snapshot = snapshots.at(-1)
  const profiles = new Map(info.agents.map((agent) => [agent.id, agent]))
  const names = new Map((snapshot?.locations ?? info.locations).map((location) => [location.id, location.name]))
  const standing = places([info.agents, ...snapshots.map((s) => s.agents)])

  return [...(snapshot?.agents ?? info.agents)]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map(({ id, name, location }) => {
      const profile = profiles.get(id)
      return {
        id,
        name,
        model: profile?.model ?? '',
        location,
        connected: profile?.connected ?? false,
        ...(standing.get(id) as Standing),
        ...(LANDMARK_OF.has(location) ? {} : { sign: names.get(location) || location }),
      }
    })
}
