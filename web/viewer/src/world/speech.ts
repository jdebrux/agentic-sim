/** What agents are saying: which messages to show, how to wrap them and for how long. */
import type { RunLog } from '../api/runLog'

export interface Said {
  seq: number
  actorId: string
  text: string
}

/** Milliseconds a message stays up: longer ones get longer, within limits. */
const SHORTEST_SHOWN = 4000
const LONGEST_SHOWN = 8000
const PER_EXTRA_CHARACTER = 60
/** Characters that the shortest time is enough to read. */
const QUICK_READ = 35
/** A speaker MUST NOT walk off before its words have been up this long. */
export const HOLD = 2000

export const shownFor = (text: string) =>
  Math.min(LONGEST_SHOWN, SHORTEST_SHOWN + Math.max(0, text.length - QUICK_READ) * PER_EXTRA_CHARACTER)
const SPOKEN: ReadonlySet<string> = new Set(['speak', 'greet', 'interact'])
/** No bubble can show more, and agents can send any amount. */
const LONGEST = 200

/**
 * Each agent's newest message from the last few seconds of the run, oldest
 * first. A viewer joining late MUST NOT get the whole history at once.
 */
export function saidLately({ info, snapshots, actions }: RunLog): Said[] {
  const tick = snapshots.at(-1)?.tick
  if (tick === undefined) return []
  const since = tick - Math.ceil(LONGEST_SHOWN / (info?.tickMs || 1000))
  const newest = new Map<string, Said>()
  for (let i = actions.length - 1; i >= 0; i--) {
    const action = actions[i]
    if (!action || action.tick < since) break
    const { seq, actorId, type, message, error } = action
    const text = message.trim().slice(0, LONGEST)
    if (text && !error && SPOKEN.has(type) && !newest.has(actorId)) newest.set(actorId, { seq, actorId, text })
  }
  return [...newest.values()].reverse()
}

/** Breaks text into at most `lines` lines of `width`. Text that doesn't fit ends in "..". */
export function wrap(text: string, width: number, measure: (text: string) => number, lines = 2): string[] {
  const wrapped: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const joined = line ? `${line} ${word}` : word
    if (measure(joined) <= width) {
      line = joined
      continue
    }
    if (line) wrapped.push(line)
    // A word wider than a line is broken wherever it must be.
    line = ''
    for (const char of word) {
      if (line && measure(line + char) > width) {
        wrapped.push(line)
        line = ''
      }
      line += char
    }
  }
  if (line) wrapped.push(line)
  if (wrapped.length <= lines) return wrapped

  let last = wrapped[lines - 1] as string
  while (last && measure(`${last}..`) > width) last = last.slice(0, -1)
  return [...wrapped.slice(0, lines - 1), `${last.trimEnd()}..`]
}

/** Times each message from when it was first seen. */
export function createSpeech() {
  let heard = new Map<number, { since: number; dropped: boolean }>()
  let up: Said[] = []

  const of = (actorId: string) => up.find((message) => message.actorId === actorId)

  return {
    /** Takes in the latest messages. The other methods answer about these. */
    hear(said: readonly Said[], now: number): Said[] {
      heard = new Map(said.map(({ seq }) => [seq, heard.get(seq) ?? { since: now, dropped: false }]))
      up = said.filter(({ seq, text }) => {
        const { since, dropped } = heard.get(seq) as { since: number; dropped: boolean }
        return !dropped && now - since < shownFor(text)
      })
      return up
    },
    of,
    /** True while an agent's words are too new for it to leave. */
    holds(actorId: string, now: number): boolean {
      const message = of(actorId)
      return message !== undefined && now - (heard.get(message.seq) as { since: number }).since < HOLD
    },
    /** Takes down what an agent said, because it is leaving. */
    drop(actorId: string) {
      const message = of(actorId)
      if (!message) return
      ;(heard.get(message.seq) as { dropped: boolean }).dropped = true
      up = up.filter((other) => other !== message)
    },
  }
}
