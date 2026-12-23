import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import { PixelStage } from '../pixi/PixelStage'
import { EMOTE_STUDY_SIZE, EmoteStudy } from './EmoteStudy'
import { PALETTES } from './palette'

const meta = preview.meta({
  component: EmoteStudy,
  args: { mode: 'day', animate: true },
  render: ({ mode, animate }) => (
    <div style={{ height: '100vh' }}>
      <PixelStage
        logicalWidth={EMOTE_STUDY_SIZE.width}
        logicalHeight={EMOTE_STUDY_SIZE.height}
        background={PALETTES[mode].sky}
        label={`Emote study, ${mode}`}
      >
        <EmoteStudy mode={mode} animate={animate} />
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
    const stage = canvas.getByRole('img', { name: 'Emote study, day' })
    await waitFor(() => expect(stage).toHaveAttribute('data-ready'))
  },
})
