import { useState } from 'react'
import { expect, fn } from 'storybook/test'
import preview from '../../.storybook/preview'
import { parseEvent } from '../api/parse'
import { applyEvents, emptyRunLog } from '../api/runLog'
import { ActivityPanel } from './ActivityPanel'

const agents = [
  { id: 'ada', name: 'Ada', model: 'anthropic/claude', goals: ['make friends', 'trade'] },
  { id: 'bo', name: 'Bo', model: 'openai/gpt', goals: [] },
].map((agent) => ({ ...agent, location: 'loc_market', energy: 90, credits: 10, connected: true }))

const act = (seq: number, type: string, actor: string, target: string, payload: object) => ({
  seq,
  tick: seq - 2,
  type,
  actor_id: actor,
  target_id: target,
  payload,
})

const events = [
  {
    seq: 1,
    type: 'run_start',
    payload: { tick_ms: 1000, locations: [{ id: 'loc_market', name: 'Marketplace' }], agents },
  },
  { seq: 2, type: 'tick', payload: { snapshot: { timestep: 0, agents, locations: [] } } },
  act(3, 'greet', 'ada', 'bo', {
    message:
      'Good morning! I have been walking the island since dawn and I would love to hear what you have seen at the market.',
    reason: 'Bo is new here and my goal is to make friends.',
  }),
  act(4, 'trade', 'bo', 'ada', { reason: 'I have credits to spare.' }),
  act(5, 'trade', 'ada', 'cy', { error: 'target cy not found for trade', reason: 'Trying everyone.' }),
]

const log = applyEvents(
  emptyRunLog,
  events.map(parseEvent).filter((event) => event !== null),
).log

const meta = preview.meta({
  component: ActivityPanel,
  args: { log, selected: undefined, onSelect: () => {}, onCollapse: fn() },
  render: (args) => {
    const [selected, setSelected] = useState(args.selected)
    return (
      <div style={{ height: '100vh', display: 'flex' }}>
        <ActivityPanel {...args} selected={selected} onSelect={setSelected} />
      </div>
    )
  },
})

export const Everyone = meta.story({
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getAllByRole('listitem')[0]).toHaveTextContent('Ada traded with cy')
    await expect(canvas.queryByText(/Why:/)).toBeNull()

    await userEvent.click(canvas.getByRole('button', { name: 'Bo' }))

    await expect(canvas.getByRole('button', { name: 'Bo' })).toHaveAttribute('aria-pressed', 'true')
    await expect(canvas.getByText('Why: I have credits to spare.')).toBeVisible()
    await expect(canvas.getAllByRole('listitem')).toHaveLength(2)
  },
})

export const Collapsing = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Collapse activity' }))

    await expect(args.onCollapse).toHaveBeenCalled()
  },
})

export const OneAgent = meta.story({ args: { selected: 'ada' } })
export const Empty = meta.story({ args: { log: emptyRunLog } })
