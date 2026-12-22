import { describe, expect, it } from 'vitest'
import recording from './__fixtures__/go-agent-run.json'
import { parseEvent } from './parse'
import { actionsInto, applyEvents, emptyRunLog, snapshotAt } from './runLog'
import type { RunEvent } from './types'

/** A real two-agent go-agent run, recorded by internal/api/contract_test.go. */
const events = recording.map((raw) => parseEvent(raw)).filter((e) => e !== null)
const full = applyEvents(emptyRunLog, events).log

describe('parseEvent', () => {
  it('understands every event in a real run', () => {
    expect(events).toHaveLength(recording.length)
    expect(events.filter((e) => e.kind === 'unknown')).toEqual([])
  })

  it('rejects messages without a sequence number', () => {
    for (const raw of [null, 'x', [], {}, { seq: 0 }, { seq: 1.5 }]) expect(parseEvent(raw)).toBeNull()
  })

  it('keeps the seq of malformed events', () => {
    expect(parseEvent({ seq: 3, type: 'tick' })).toEqual({ kind: 'unknown', seq: 3 })
  })

  it('accepts action types it has never heard of', () => {
    expect(parseEvent({ seq: 1, type: 'dance', actor_id: 'a' })).toMatchObject({
      kind: 'action',
      action: { type: 'dance', actorId: 'a', error: '' },
    })
  })
})

describe('applyEvents', () => {
  it('rebuilds the whole run', () => {
    expect(full.lastSeq).toBe(recording.length)
    expect(full.ended).toBe('completed')
    expect(full.info).toMatchObject({ tickMs: 100, durationMs: 650 })
    expect(full.info?.agents.map((a) => [a.id, a.connected])).toEqual([
      ['a', true],
      ['b', true],
    ])
    expect(full.info?.agents.map((a) => a.model)).toEqual(['anthropic/claude', 'openai/gpt'])
  })

  it('gives the same log whether events arrive one at a time or all at once', () => {
    const live = events.reduce((log, event) => applyEvents(log, [event]).log, emptyRunLog)
    expect(live).toEqual(full)
  })

  it('ignores a replay of events it already has', () => {
    expect(applyEvents(full, events).log).toBe(full)
  })

  it('stops at a gap and continues once it is filled', () => {
    const withHole: RunEvent[] = events.filter((e) => e.seq !== 4)
    const stalled = applyEvents(emptyRunLog, withHole)
    expect(stalled.gap).toBe(true)
    expect(stalled.log.lastSeq).toBe(3)
    expect(applyEvents(stalled.log, events)).toEqual({ log: full, gap: false })
  })
})

describe('state at a tick', () => {
  it('has snapshots for consecutive ticks from 0', () => {
    expect(full.snapshots.map((s) => s.tick)).toEqual(full.snapshots.map((_, i) => i))
  })

  it('matches what the actions stamped with the previous tick reported', () => {
    let checked = 0
    for (const { tick, agents } of full.snapshots) {
      for (const action of actionsInto(full, tick)) {
        expect(action.tick).toBe(tick - 1)
        if (action.type === 'move' && !action.error) {
          expect(agents.find((a) => a.id === action.actorId)?.location).toBe(action.location)
        }
        checked++
      }
    }
    expect(checked).toBe(full.actions.length)
  })

  it('clamps to the recorded range', () => {
    const last = full.snapshots.at(-1)
    expect(snapshotAt(full, 1e9)).toBe(last)
    expect(snapshotAt(full, -1)).toBeUndefined()
    expect(snapshotAt(emptyRunLog, 0)).toBeUndefined()
  })
})
