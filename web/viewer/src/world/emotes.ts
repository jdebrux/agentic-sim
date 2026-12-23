/** What agents are visibly doing: trading, resting or failing at something. */
import { actionsInto, type RunLog } from '../api/runLog'

export type Emote = 'trade' | 'rest' | 'failed'

/** What a failure hides: an agent's own mistake matters most. */
const RANK: Record<Emote, number> = { rest: 0, trade: 1, failed: 2 }

/** From the actions that led into the latest snapshot. Both sides of a trade show it. */
export function emotesOf(log: RunLog): ReadonlyMap<string, Emote> {
  const tick = log.snapshots.at(-1)?.tick
  const emotes = new Map<string, Emote>()
  if (tick === undefined) return emotes
  const show = (id: string, emote: Emote) => {
    const current = emotes.get(id)
    if (current === undefined || RANK[emote] > RANK[current]) emotes.set(id, emote)
  }
  for (const { actorId, targetId, type, error } of actionsInto(log, tick)) {
    if (error) show(actorId, 'failed')
    else if (type === 'rest') show(actorId, 'rest')
    else if (type === 'trade') {
      show(actorId, 'trade')
      show(targetId, 'trade')
    }
  }
  return emotes
}
