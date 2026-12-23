/** What agents are visibly doing, and how long each act has been playing. */

import { actionsInto, type RunLog } from '../api/runLog'
import { ACT_FRAMES, FRAME_MS } from '../art/acts'

export interface Act {
  kind: 'rest' | 'buy' | 'sell' | 'failed'
  /** The action behind it. A new one starts the act again. */
  seq: number
  /** A buyer's seller, who the coin flies to. */
  partner?: string
}

export interface Playing extends Act {
  /** Frames since the act began, wrapping round. */
  t: number
}

/** What an agent did itself matters most, and its own mistake above all. */
const RANK: Record<Act['kind'], number> = { rest: 0, sell: 1, buy: 2, failed: 3 }

/** From the actions that led into the latest snapshot. */
export function actsOf(log: RunLog): ReadonlyMap<string, Act> {
  const tick = log.snapshots.at(-1)?.tick
  const acts = new Map<string, Act>()
  if (tick === undefined) return acts
  const show = (id: string, act: Act) => {
    const current = acts.get(id)
    if (!current || RANK[act.kind] > RANK[current.kind]) acts.set(id, act)
  }
  for (const { seq, actorId, targetId, type, error } of actionsInto(log, tick)) {
    if (error) show(actorId, { kind: 'failed', seq })
    else if (type === 'rest') show(actorId, { kind: 'rest', seq })
    else if (type === 'trade') {
      show(actorId, { kind: 'buy', seq, partner: targetId })
      show(targetId, { kind: 'sell', seq })
    }
  }
  return acts
}

const ACT_MS = ACT_FRAMES * FRAME_MS

/**
 * Plays each act through once, even if the run has moved on. Resting is the
 * exception: it goes on for as long as the agent does.
 */
export function createActing() {
  const known = new Map<string, { act: Act; since: number }>()

  return (acts: ReadonlyMap<string, Act>, now: number): ReadonlyMap<string, Playing> => {
    for (const [id, act] of acts) {
      const current = known.get(id)
      if (current?.act.seq === act.seq) continue
      if (act.kind === 'rest' && current) {
        // More rest carries on. Anything else is let finish first.
        if (current.act.kind === 'rest') current.act = act
        if (current.act.kind === 'rest' || now - current.since < ACT_MS) continue
      }
      known.set(id, { act, since: now })
    }

    const playing = new Map<string, Playing>()
    for (const [id, { act, since }] of known) {
      const over = act.kind === 'rest' ? acts.get(id)?.kind !== 'rest' : now - since >= ACT_MS
      if (!over) playing.set(id, { ...act, t: Math.floor(Math.max(0, now - since) / FRAME_MS) % ACT_FRAMES })
      // One that is over is remembered while the log still shows it, or it would play again.
      else if (!acts.has(id)) known.delete(id)
    }
    return playing
  }
}
