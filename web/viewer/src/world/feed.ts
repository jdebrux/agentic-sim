/** A run's actions in words, for reading. */
import type { RunLog } from '../api/runLog'
import type { Action } from '../api/types'

export interface Entry {
  seq: number
  tick: number
  actorId: string
  /** What happened, starting with who did it. */
  text: string
  message: string
  /** Why, as the agent told it. */
  reason: string
  error: string
}

/** More would be slow to lay out, and nobody scrolls that far back. */
export const LONGEST_FEED = 200

export function namesOf({ info, snapshots }: RunLog) {
  const snapshot = snapshots.at(-1)
  const agents = new Map((info?.agents ?? []).map((agent) => [agent.id, agent.name || agent.id]))
  const places = new Map((snapshot?.locations ?? info?.locations ?? []).map((l) => [l.id, l.name || l.id]))
  return {
    agent: (id: string) => agents.get(id) ?? (id || 'someone'),
    place: (id: string) => places.get(id) ?? (id || 'nowhere'),
  }
}

type Names = ReturnType<typeof namesOf>

function deed({ type, targetId, location }: Action, names: Names): string {
  const target = names.agent(targetId)
  switch (type) {
    case 'move':
      return `moved to ${names.place(location)}`
    case 'speak':
      return targetId ? `said to ${target}` : 'said'
    case 'greet':
      return `greeted ${target}`
    case 'interact':
      return `interacted with ${target}`
    case 'trade':
      return `traded with ${target}`
    case 'rest':
      return 'rested'
    case 'idle':
      return 'did nothing'
    default:
      // Agents can ask for anything.
      return `tried "${type}"`
  }
}

/** Newest first. With `about`, only what that agent did or had aimed at it. */
export function feedOf(log: RunLog, about?: string): Entry[] {
  const names = namesOf(log)
  const entries: Entry[] = []
  for (let i = log.actions.length - 1; i >= 0 && entries.length < LONGEST_FEED; i--) {
    const action = log.actions[i] as Action
    const { seq, tick, actorId, targetId, message, reason, error } = action
    if (about !== undefined && actorId !== about && targetId !== about) continue
    entries.push({ seq, tick, actorId, text: `${names.agent(actorId)} ${deed(action, names)}`, message, reason, error })
  }
  return entries
}
