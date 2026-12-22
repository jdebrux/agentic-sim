import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import { PixelStage } from '../pixi/PixelStage'
import { CREATURE_SHEET_SIZE, CreatureSheet } from './CreatureSheet'
import { PALETTES } from './palette'

const meta = preview.meta({
  title: 'Art/Creatures',
  component: CreatureSheet,
  args: { mode: 'day', animate: true },
  render: ({ mode, animate }) => (
    <div style={{ height: '100vh' }}>
      <PixelStage
        logicalWidth={CREATURE_SHEET_SIZE.width}
        logicalHeight={CREATURE_SHEET_SIZE.height}
        background={PALETTES[mode].sky}
        label={`Creature sheet, ${mode}`}
      >
        <CreatureSheet mode={mode} animate={animate} />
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
    const stage = canvas.getByRole('img', { name: 'Creature sheet, day' })
    await waitFor(() => expect(stage).toHaveAttribute('data-ready'))
  },
})
