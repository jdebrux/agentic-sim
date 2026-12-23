import { describe, expect, it } from 'vitest'
import { emptyRunLog, type RunLog } from '../api/runLog'
import type { Action } from '../api/types'
import { createSpeech, HOLD, saidLately, shownFor, wrap } from './speech'

const say = (seq: number, tick: number, actorId: string, message: string, rest: Partial<Action> = {}): Action => ({
  seq,
  tick,
  type: 'speak',
  actorId,
  targetId: '',
  message,
  reason: '',
  location: '',
  error: '',
  energyDelta: -1,
  creditsTransferred: 0,
  ...rest,
})

const at = (tick: number, ...actions: Action[]): RunLog => ({
  ...emptyRunLog,
  info: { tickMs: 1000, durationMs: 60_000, locations: [], agents: [] },
  snapshots: [{ tick, agents: [], locations: [] }],
  actions,
})

describe('saidLately', () => {
  it('has nothing before the first tick', () => {
    expect(saidLately(emptyRunLog)).toEqual([])
  })

  it('gives each agent its newest message, oldest first', () => {
    const log = at(9, say(1, 7, 'a', 'one'), say(2, 8, 'b', 'two'), say(3, 8, 'a', 'three'))

    expect(saidLately(log).map(({ actorId, text }) => [actorId, text])).toEqual([
      ['b', 'two'],
      ['a', 'three'],
    ])
  })

  it('leaves out old, failed, silent and unspoken actions', () => {
    const log = at(
      20,
      say(1, 2, 'old', 'long ago'),
      say(2, 19, 'failed', 'anyone?', { type: 'greet', error: 'not here' }),
      say(3, 19, 'silent', '  '),
      say(4, 19, 'mover', 'off I go', { type: 'move' }),
    )

    expect(saidLately(log)).toEqual([])
  })
})

describe('wrap', () => {
  const chars = (text: string) => text.length

  it('breaks between words', () => {
    expect(wrap('fancy a trade', 8, chars)).toEqual(['fancy a', 'trade'])
  })

  it('breaks a word wider than a line', () => {
    expect(wrap('abcdefgh', 5, chars)).toEqual(['abcde', 'fgh'])
  })

  it('cuts what does not fit', () => {
    expect(wrap('one two three four five', 7, chars)).toEqual(['one two', 'three..'])
  })
})

describe('shownFor', () => {
  it('gives longer messages longer, within limits', () => {
    expect([shownFor('hi'), shownFor('x'.repeat(60)), shownFor('x'.repeat(200))]).toEqual([4000, 5500, 8000])
  })
})

describe('createSpeech', () => {
  const said = [{ seq: 1, actorId: 'a', text: 'hi' }]

  it('takes a message down once it has been up long enough', () => {
    const speech = createSpeech()

    expect(speech.hear(said, 100)).toEqual(said)
    expect(speech.hear(said, 100 + shownFor('hi') - 1)).toEqual(said)
    expect(speech.hear(said, 100 + shownFor('hi'))).toEqual([])
  })

  it('holds a speaker while its words are new', () => {
    const speech = createSpeech()
    speech.hear(said, 100)

    expect(speech.holds('a', 100 + HOLD - 1)).toBe(true)
    expect(speech.holds('a', 100 + HOLD)).toBe(false)
    expect(speech.holds('quiet', 100)).toBe(false)
  })

  it('does not bring back the words of an agent that left', () => {
    const speech = createSpeech()
    speech.hear(said, 100)
    speech.drop('a')

    expect(speech.of('a')).toBeUndefined()
    expect(speech.hear(said, 200)).toEqual([])
  })
})
