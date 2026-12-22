import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import { PixelStage } from '../pixi/PixelStage'
import { WORLD_SIZE } from './layout'
import { PALETTES } from './palette'
import { WorldMap } from './WorldMap'

const meta = preview.meta({
  component: WorldMap,
  args: { mode: 'day', animate: true },
  render: ({ mode, animate }) => (
    <div style={{ height: '100vh' }}>
      <PixelStage
        logicalWidth={WORLD_SIZE.width}
        logicalHeight={WORLD_SIZE.height}
        background={PALETTES[mode].sky}
        label={`World layout, ${mode}`}
      >
        <WorldMap mode={mode} animate={animate} />
      </PixelStage>
    </div>
  ),
})

export const Day = meta.story({})
export const Night = meta.story({ args: { mode: 'night' } })
export const Still = meta.story({ args: { animate: false } })

export const Renders = meta.story({
  args: { animate: false },
  play: async ({ canvas }) => {
    const stage = canvas.getByRole('img', { name: 'World layout, day' })
    await waitFor(() => expect(stage).toHaveAttribute('data-ready'))
  },
})
