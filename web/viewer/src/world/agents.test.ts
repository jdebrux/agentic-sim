import { describe, expect, it } from 'vitest'
import recording from '../api/__fixtures__/go-agent-run.json'
import { parseEvent } from '../api/parse'
import { applyEvents, emptyRunLog, type RunLog } from '../api/runLog'
import { placeAgents } from './agents'

const log = applyEvents(
  emptyRunLog,
  recording.map(parseEvent).filter((e) => e !== null),
).log

const at = (location: string): RunLog => {
  const last = log.snapshots.at(-1)
  if (!last) throw new Error('the recording has no snapshots')
  return { ...log, snapshots: [{ ...last, agents: last.agents.map((agent) => ({ ...agent, location })) }] }
}

describe('placeAgents', () => {
  it('has nobody before the run starts', () => {
    expect(placeAgents(emptyRunLog)).toEqual([])
  })

  it('stands each agent where the latest snapshot says, with its declared model', () => {
    expect(placeAgents(log).map(({ id, model, landmark, place }) => [id, model, landmark, place])).toEqual([
      ['a', 'anthropic/claude', 'market', 0],
      ['b', 'openai/gpt', 'market', 1],
    ])
  })

  it('uses the starting positions until the first snapshot', () => {
    expect(placeAgents({ ...log, snapshots: [] }).map((agent) => agent.landmark)).toEqual(['plaza', 'plaza'])
  })

  it('keeps agents in unknown locations at the plaza, under a sign', () => {
    expect(placeAgents(at('loc_cave'))[0]).toMatchObject({ landmark: 'plaza', sign: 'loc_cave' })
  })

  it('keeps an agent on its spot while others come and go', () => {
    const [start] = log.snapshots
    if (!start) throw new Error('the recording has no snapshots')
    const frame = (tick: number, ...locations: string[]) => ({
      ...start,
      tick,
      agents: start.agents.map((agent, i) => ({ ...agent, location: locations[i] ?? agent.location })),
    })
    const snapshots = [frame(0, 'loc_park', 'loc_market'), frame(1, 'loc_market', 'loc_market')]

    expect(placeAgents({ ...log, snapshots }).map(({ id, place }) => [id, place])).toEqual([
      ['a', 1],
      ['b', 0],
    ])
  })

  it('does not mistake an object property for a landmark', () => {
    expect(placeAgents(at('toString'))[0]).toMatchObject({ landmark: 'plaza', sign: 'toString' })
  })
})
