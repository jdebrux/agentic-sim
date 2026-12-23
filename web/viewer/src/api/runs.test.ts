import { describe, expect, it } from 'vitest'
import { parseRuns } from './runs'

describe('parseRuns', () => {
  it('reads the runs and drops what has no ID', () => {
    expect(parseRuns({ runs: [{ id: 'a', status: 'running', ticks: 3, events: 9 }, { status: 'x' }, null] })).toEqual([
      { id: 'a', status: 'running', ticks: 3 },
    ])
  })

  it('has no runs for anything unexpected', () => {
    expect([parseRuns(null), parseRuns({}), parseRuns({ runs: 'no' })]).toEqual([[], [], []])
  })
})
