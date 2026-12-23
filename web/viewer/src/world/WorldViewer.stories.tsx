import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import recording from '../api/__fixtures__/go-agent-run.json'
import type { Connect } from '../api/watchRun'
import { WorldViewer } from './WorldViewer'

const meta = preview.meta({
  component: WorldViewer,
  // No story may ask a real server for its runs.
  args: { seed: 1, sky: 'day', listRuns: async () => [] },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh' }}>
        <Story />
      </div>
    ),
  ],
})

export const Default = meta.story({})
export const OtherSeed = meta.story({ args: { seed: 7 } })

export const Zooms = meta.story({
  play: async ({ canvas, userEvent }) => {
    const stage = await canvas.findByRole('img', { name: 'Generated world, seed 1, day' })
    await waitFor(() => expect(stage).toHaveAttribute('data-ready'))
    const scale = () => Number(stage.getAttribute('data-scale'))
    const buffer = () => stage.querySelector('canvas')?.width ?? 0
    const before = { scale: scale(), buffer: buffer() }

    await userEvent.click(canvas.getByRole('button', { name: 'Zoom in' }))

    await waitFor(() => expect(scale()).toBe(before.scale + 1))
    // Closer in, the same space holds fewer art pixels.
    await waitFor(() => expect(buffer()).toBeLessThan(before.buffer))
  },
})

export const Night = meta.story({ args: { sky: 'night' } })

export const ChangesSky = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Sky: Day' }))
    const stage = await canvas.findByRole('img', { name: 'Generated world, seed 1, night' })
    await waitFor(() => expect(stage).toHaveAttribute('data-ready'))
    await expect(canvas.getByRole('button', { name: 'Sky: Night' })).toBeVisible()
    window.localStorage.removeItem('agentic-sim.sky')
  },
})

/** Plays back a recorded run, so no server is needed. */
const replay =
  (events: readonly unknown[]): Connect =>
  (_url, handlers) => {
    handlers.open()
    for (const event of events) handlers.message(JSON.stringify(event))
    return () => {}
  }

const lost: Connect = (_url, handlers) => {
  handlers.error(true)
  return () => {}
}

export const RecordedRun = meta.story({
  args: { run: 'recorded', connect: replay(recording) },
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByRole('status')).toHaveTextContent('Run ended'))
    const agents = canvas.getByRole('list', { name: 'Agents' })
    await expect([...agents.children].map((item) => item.textContent)).toEqual([
      'A is at loc_market',
      'B is at loc_market',
    ])
  },
})

const meeting = [
  { id: 'ada', name: 'Ada', model: 'anthropic/claude' },
  { id: 'bo', name: 'Bartholomew the Bold', model: 'openai/gpt' },
  { id: 'cy', name: 'Cy', model: 'gemini/pro' },
].map((agent) => ({ ...agent, location: 'loc_default', connected: true }))

const chat = (seq: number, actor: string, message: string) => ({
  seq,
  tick: 0,
  type: 'speak',
  actor_id: actor,
  payload: { message },
})

export const Chatting = meta.story({
  args: {
    run: 'chat',
    connect: replay([
      { seq: 1, type: 'run_start', payload: { tick_ms: 1000, locations: [], agents: meeting } },
      { seq: 2, type: 'tick', payload: { snapshot: { timestep: 0, agents: meeting, locations: [] } } },
      chat(3, 'ada', 'Hello! Fancy a trade?'),
      chat(4, 'bo', 'Zoë says the café by the clock tower is lovely at this time of day 🌸'),
    ]),
  },
  play: async ({ canvas }) => {
    const stage = await canvas.findByRole('img', { name: 'Generated world, seed 1, day' })
    await waitFor(() => expect(stage).toHaveAttribute('data-ready'))
    await expect(canvas.getByRole('list', { name: 'Messages' })).toHaveTextContent('Ada says: Hello!')
  },
})

export const Inspecting = meta.story({
  args: { run: 'recorded', connect: replay(recording) },
  play: async ({ canvas, userEvent }) => {
    // Narrow windows start with the panel collapsed.
    const tab = canvas.queryByRole('button', { name: '« Activity' })
    if (tab) await userEvent.click(tab)
    await userEvent.click(await canvas.findByRole('button', { name: 'Collapse activity' }))
    await expect(canvas.queryByRole('complementary')).toBeNull()
    await userEvent.click(canvas.getByRole('button', { name: '« Activity' }))

    await userEvent.click(await canvas.findByRole('button', { name: 'A' }))

    await expect(canvas.getByRole('complementary', { name: 'Activity' })).toHaveTextContent('anthropic/claude')
  },
})

export const UnknownLocation = meta.story({
  args: {
    run: 'cave',
    connect: replay([
      {
        seq: 1,
        type: 'run_start',
        payload: {
          locations: [{ id: 'loc_cave', name: 'Old cave' }],
          agents: [{ id: 'bat', name: 'Bat', location: 'loc_cave', connected: true }],
        },
      },
    ]),
  },
})

export const MissingRun = meta.story({ args: { run: 'gone', connect: lost } })
