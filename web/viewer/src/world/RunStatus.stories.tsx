import { expect } from 'storybook/test'
import preview from '../../.storybook/preview'
import { RunStatus } from './RunStatus'

const alice = {
  id: 'alice',
  name: 'Alice',
  model: 'anthropic/claude',
  location: 'loc_market',
  connected: true,
  landmark: 'market',
  place: 0,
} as const

const meta = preview.meta({
  component: RunStatus,
  args: { connection: 'open', tick: 4, agents: [alice] },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh', position: 'relative' }}>
        <Story />
      </div>
    ),
  ],
})

export const Live = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('status')).toHaveTextContent('Live · tick 4')
    await expect(canvas.getByRole('listitem')).toHaveTextContent('Alice is at loc_market')
  },
})
export const Connecting = meta.story({ args: { connection: 'connecting', tick: undefined, agents: [] } })
export const Ended = meta.story({ args: { connection: 'ended' } })
export const Failed = meta.story({ args: { connection: 'failed', tick: undefined, agents: [] } })
export const AgentOffline = meta.story({ args: { agents: [alice, { ...alice, id: 'bob', connected: false }] } })
export const Said = meta.story({
  args: { said: [{ seq: 6, actorId: 'alice', text: 'Fancy a trade?' }] },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('list', { name: 'Messages' })).toHaveTextContent('Alice says: Fancy a trade?')
  },
})

export const Activity = meta.story({
  args: { acts: new Map([['alice', { kind: 'rest', seq: 1 }]]) },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('list', { name: 'Activity' })).toHaveTextContent('Alice is resting')
  },
})
