import { describe, expect, it } from 'vitest'
import { emptyRunLog, type RunLog } from '../api/runLog'
import type { Action } from '../api/types'
import { feedOf, LONGEST_FEED } from './feed'

const act = (seq: number, actorId: string, type: string, rest: Partial<Action> = {}): Action => ({
  seq,
  tick: seq,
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

const agent = (id: string, name: string) => ({
  id,
  name,
  location: 'sq',
  energy: 100,
  credits: 1,
  traits: { friendliness: 0, curiosity: 0 },
  goals: [],
  connected: true,
  model: '',
})

const log = (...actions: Action[]): RunLog => ({
  ...emptyRunLog,
  info: {
    tickMs: 1000,
    durationMs: 1000,
    locations: [{ id: 'sq', name: 'The Square', description: '' }],
    agents: [agent('a', 'Ada'), agent('b', 'Bo'), agent('c', 'Cy')],
  },
  actions,
})

describe('feedOf', () => {
  it('puts actions in words, newest first', () => {
    const run = log(
      act(1, 'a', 'move', { location: 'sq' }),
      act(2, 'b', 'greet', { targetId: 'a', message: 'hi' }),
      act(3, 'c', 'dance'),
    )

    expect(feedOf(run).map((entry) => entry.text)).toEqual([
      'Cy tried "dance"',
      'Bo greeted Ada',
      'Ada moved to The Square',
    ])
  })

  it('keeps what an agent did and what was aimed at it', () => {
    const run = log(act(1, 'a', 'rest'), act(2, 'b', 'trade', { targetId: 'a' }), act(3, 'c', 'idle'))

    expect(feedOf(run, 'a').map((entry) => entry.seq)).toEqual([2, 1])
  })

  it('stops at a readable length', () => {
    const run = log(...Array.from({ length: LONGEST_FEED + 5 }, (_, i) => act(i + 1, 'a', 'rest')))

    expect(feedOf(run)).toHaveLength(LONGEST_FEED)
  })
})
