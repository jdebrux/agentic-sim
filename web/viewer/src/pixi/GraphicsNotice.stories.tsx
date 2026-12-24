import { expect, fn } from 'storybook/test'
import preview from '../../.storybook/preview'
import { GraphicsNotice } from './GraphicsNotice'
import './PixelStage.css'

const meta = preview.meta({
  component: GraphicsNotice,
  args: { onReload: fn() },
  decorators: [
    (Story) => (
      <div className="pixel-stage-box" style={{ height: '100vh' }}>
        <Story />
      </div>
    ),
  ],
})

export const Stopped = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Reload' }))
    await expect(args.onReload).toHaveBeenCalled()
  },
})
