import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import { PixelStage } from '../pixi/PixelStage'
import { PALETTES } from './palette'
import { SHEET_SIZE, StyleSheet } from './StyleSheet'

const meta = preview.meta({
  title: 'Art/Style sheet',
  component: StyleSheet,
  args: { mode: 'day' },
  render: ({ mode }) => (
    <div style={{ height: '100vh' }}>
      <PixelStage
        logicalWidth={SHEET_SIZE.width}
        logicalHeight={SHEET_SIZE.height}
        background={PALETTES[mode].sky}
        label={`Art style sheet, ${mode}`}
      >
        <StyleSheet mode={mode} />
      </PixelStage>
    </div>
  ),
})

export const Day = meta.story({})
export const Night = meta.story({ args: { mode: 'night' } })

/** The night sheet draws, and is exposed to assistive technology by name. */
export const Renders = meta.story({
  args: { mode: 'night' },
  play: async ({ canvas }) => {
    const stage = canvas.getByRole('img', { name: 'Art style sheet, night' })
    await waitFor(() => expect(stage).toHaveAttribute('data-ready'))
  },
})
