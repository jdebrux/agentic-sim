import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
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
