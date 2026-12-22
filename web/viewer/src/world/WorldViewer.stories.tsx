import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import recording from '../api/__fixtures__/go-agent-run.json'
import type { Connect } from '../api/watchRun'
import { WorldViewer } from './WorldViewer'

const meta = preview.meta({
  component: WorldViewer,
  args: { seed: 1 },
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
    await expect(canvas.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
      'A is at loc_market',
      'B is at loc_market',
    ])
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
