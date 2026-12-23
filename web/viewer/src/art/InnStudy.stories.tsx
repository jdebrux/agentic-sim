import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import { PixelStage } from '../pixi/PixelStage'
import { InnStudy, STUDY_SIZE } from './InnStudy'
import { PALETTES } from './palette'

const meta = preview.meta({
  title: 'Art/Inn study',
  component: InnStudy,
  args: { mode: 'day' },
  render: ({ mode }) => (
    <div style={{ height: '100vh' }}>
      <PixelStage
        logicalWidth={STUDY_SIZE.width}
        logicalHeight={STUDY_SIZE.height}
        background={PALETTES[mode].sky}
        label={`Inn study, ${mode}`}
      >
        <InnStudy mode={mode} />
      </PixelStage>
    </div>
  ),
})

export const Day = meta.story({})
export const Night = meta.story({ args: { mode: 'night' } })

export const Renders = meta.story({
  play: async ({ canvas }) => {
    const stage = canvas.getByRole('img', { name: 'Inn study, day' })
    await waitFor(() => expect(stage).toHaveAttribute('data-ready'))
  },
})
