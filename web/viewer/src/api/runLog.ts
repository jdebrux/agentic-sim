import type { Action, RunEndReason, RunEvent, RunInfo, Snapshot } from './types'

/**
 * Everything received about one run. State at any tick comes from snapshots;
 * actions only explain how it got there, so engine rules are never re-run here.
 */
export interface RunLog {
  lastSeq: number
  info: RunInfo | null
  /** Ascending by tick. */
  snapshots: readonly Snapshot[]
  /** Ascending by seq, and therefore by tick. */
  actions: readonly Action[]
  ended: RunEndReason | null
}

export const emptyRunLog: RunLog = { lastSeq: 0, info: null, snapshots: [], actions: [], ended: null }

export interface Applied {
  log: RunLog
  /** True if an event was missing. Nothing from the gap onwards was applied. */
  gap: boolean
}

/** Appends a batch in seq order. Already-seen events are skipped, so replaying from the start is safe. */
export function applyEvents(log: RunLog, events: readonly RunEvent[]): Applied {
  let { lastSeq, info, ended } = log
  const snapshots: Snapshot[] = []
  const actions: Action[] = []
  let gap = false

  for (const event of events) {
    if (event.seq <= lastSeq) continue
    if (event.seq !== lastSeq + 1) {
      gap = true
      break
    }
    lastSeq = event.seq
    if (event.kind === 'start') info = event.info
    else if (event.kind === 'tick') snapshots.push(event.snapshot)
    else if (event.kind === 'action') actions.push(event.action)
    else if (event.kind === 'end') ended = event.reason
  }

  if (lastSeq === log.lastSeq) return { log, gap }
  return {
    log: {
      lastSeq,
      info,
      ended,
      snapshots: snapshots.length ? log.snapshots.concat(snapshots) : log.snapshots,
      actions: actions.length ? log.actions.concat(actions) : log.actions,
    },
    gap,
  }
}

/** Index of the first item whose tick is >= `tick`. */
function lowerBound(items: readonly { tick: number }[], tick: number): number {
  let low = 0
  let high = items.length
  while (low < high) {
    const mid = (low + high) >>> 1
    if ((items[mid]?.tick ?? tick) < tick) low = mid + 1
    else high = mid
  }
  return low
}

/** The world as of `tick`: the latest snapshot at or before it. Live view and scrubbing both use this. */
export function snapshotAt(log: RunLog, tick: number): Snapshot | undefined {
  return log.snapshots[lowerBound(log.snapshots, tick + 1) - 1]
}

/** The actions that produced the snapshot at `tick`; they are stamped `tick - 1`. */
export function actionsInto(log: RunLog, tick: number): readonly Action[] {
  return log.actions.slice(lowerBound(log.actions, tick - 1), lowerBound(log.actions, tick))
}
