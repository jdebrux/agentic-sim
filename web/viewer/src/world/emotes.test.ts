import { describe, expect, it } from 'vitest'
import { emptyRunLog, type RunLog } from '../api/runLog'
import type { Action } from '../api/types'
import { emotesOf } from './emotes'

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

describe('emotesOf', () => {
  it('has nothing before the first tick', () => {
    expect(emotesOf(emptyRunLog).size).toBe(0)
  })

  it('shows rests, both sides of a trade, and failures', () => {
    const log = at(
      5,
      act(1, 4, 'sleeper', 'rest'),
      act(2, 4, 'buyer', 'trade', { targetId: 'seller' }),
      act(3, 4, 'seller', 'rest'),
      act(4, 4, 'clumsy', 'greet', { error: 'not here' }),
    )

    expect([...emotesOf(log)]).toEqual([
      ['sleeper', 'rest'],
      ['buyer', 'trade'],
      ['seller', 'trade'],
      ['clumsy', 'failed'],
    ])
  })

  it('forgets earlier ticks', () => {
    expect(emotesOf(at(5, act(1, 3, 'a', 'rest'))).size).toBe(0)
  })

  it('shows no coin for a trade that failed', () => {
    const log = at(1, act(1, 0, 'a', 'trade', { targetId: 'b', error: 'no credits' }))

    expect([...emotesOf(log)]).toEqual([['a', 'failed']])
  })
})
