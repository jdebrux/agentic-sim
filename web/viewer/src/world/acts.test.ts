import { describe, expect, it } from 'vitest'
import { emptyRunLog, type RunLog } from '../api/runLog'
import type { Action } from '../api/types'
import { ACT_FRAMES, FRAME_MS } from '../art/acts'
import { type Act, actsOf, createActing } from './acts'

const act = (seq: number, tick: number, actorId: string, type: string, rest: Partial<Action> = {}): Action => ({
  seq,
  tick,
  type,
  actorId,
  targetId: '',
  message: '',
  reason: '',
  location: '',
  error: '',
  energyDelta: 0,
  creditsTransferred: 0,
  ...rest,
})

const at = (tick: number, ...actions: Action[]): RunLog => ({
  ...emptyRunLog,
  snapshots: [{ tick, agents: [], locations: [] }],
  actions,
})

const kinds = (log: RunLog) => [...actsOf(log)].map(([id, act]) => [id, act.kind])

describe('actsOf', () => {
  it('has nothing before the first tick', () => {
    expect(actsOf(emptyRunLog).size).toBe(0)
  })

  it('shows rests, both sides of a trade, and failures', () => {
    const log = at(
      5,
      act(1, 4, 'sleeper', 'rest'),
      act(2, 4, 'buyer', 'trade', { targetId: 'seller' }),
      act(3, 4, 'seller', 'rest'),
      act(4, 4, 'clumsy', 'greet', { error: 'not here' }),
    )

    expect(kinds(log)).toEqual([
      ['sleeper', 'rest'],
      ['buyer', 'buy'],
      ['seller', 'sell'],
      ['clumsy', 'failed'],
    ])
    expect(actsOf(log).get('buyer')?.partner).toBe('seller')
  })

  it('forgets earlier ticks', () => {
    expect(actsOf(at(5, act(1, 3, 'a', 'rest'))).size).toBe(0)
  })

  it('shows no coin for a trade that failed', () => {
    expect(kinds(at(1, act(1, 0, 'a', 'trade', { targetId: 'b', error: 'no credits' })))).toEqual([['a', 'failed']])
  })
})

describe('createActing', () => {
  const length = ACT_FRAMES * FRAME_MS
  const acts = (kind: Act['kind'], seq: number) => new Map([['a', { kind, seq }]])
  const nothing = new Map<string, Act>()

  it('plays a one-off through once, even after the run moves on', () => {
    const acting = createActing()
    acting(acts('failed', 1), 0)

    expect(acting(nothing, length - 1).get('a')?.kind).toBe('failed')
    expect(acting(nothing, length).size).toBe(0)
  })

  it('does not replay an act the run still shows', () => {
    const acting = createActing()
    acting(acts('failed', 1), 0)
    acting(acts('failed', 1), length)

    expect(acting(acts('failed', 1), length + 1).size).toBe(0)
  })

  it('never counts backwards, as a frame can be stamped before the act began', () => {
    const acting = createActing()
    acting(acts('buy', 1), 100)

    expect(acting(acts('buy', 1), 90).get('a')?.t).toBe(0)
  })

  it('carries rest on without starting over', () => {
    const acting = createActing()
    acting(acts('rest', 1), 0)

    expect(acting(acts('rest', 2), 10 * FRAME_MS).get('a')?.t).toBe(10)
    expect(acting(nothing, 11 * FRAME_MS).size).toBe(0)
  })

  it('lets a one-off finish before resting', () => {
    const acting = createActing()
    acting(acts('buy', 1), 0)

    expect(acting(acts('rest', 2), 100).get('a')?.kind).toBe('buy')
    expect(acting(acts('rest', 2), length).get('a')?.kind).toBe('rest')
  })
})
