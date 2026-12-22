import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import { PixelStage } from '../pixi/PixelStage'
import { MarketSquare } from './MarketSquare'
import { MARKET_SIZE } from './market'
import { PALETTES } from './palette'

const meta = preview.meta({
  title: 'Art/Market square',
  component: MarketSquare,
  args: { mode: 'day', animate: true },
  render: ({ mode, animate }) => (
    <div style={{ height: '100vh' }}>
      <PixelStage
        logicalWidth={MARKET_SIZE.width}
        logicalHeight={MARKET_SIZE.height}
        background={PALETTES[mode].sky}
        label={`Market square, ${mode}`}
      >
        <MarketSquare mode={mode} animate={animate} />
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
    const stage = canvas.getByRole('img', { name: 'Market square, day' })
    await waitFor(() => expect(stage).toHaveAttribute('data-ready'))
  },
})
