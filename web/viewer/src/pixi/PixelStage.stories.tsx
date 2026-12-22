import { expect, waitFor } from 'storybook/test'
import preview from '../../.storybook/preview'
import { CALIBRATION_SIZE, PixelGrid } from './PixelGrid'
import { PixelStage } from './PixelStage'

const meta = preview.meta({
  component: PixelStage,
  tags: ['ai-generated'],
  args: {
    logicalWidth: CALIBRATION_SIZE.width,
    logicalHeight: CALIBRATION_SIZE.height,
    label: 'Pixel calibration grid',
    children: <PixelGrid />,
  },
  decorators: [
    (Story) => (
      <div style={{ height: '100vh' }}>
        <Story />
      </div>
    ),
  ],
})

/** Largest integer scale that fits the viewport: how the world view will size itself. */
export const Fit = meta.story({})

export const Scale1x = meta.story({ name: '1×', args: { scale: 1 } })
export const Scale2x = meta.story({ name: '2×', args: { scale: 2 } })
export const Scale3x = meta.story({ name: '3×', args: { scale: 3 } })
export const Scale4x = meta.story({ name: '4×', args: { scale: 4 } })

/**
 * Proves the stage's CSS loaded and sized the canvas to an exact integer
 * multiple of the buffer in device pixels.
 */
export const CssCheck = meta.story({
  args: { scale: 3 },
  play: async ({ canvas }) => {
    const stage = canvas.getByRole('img', { name: 'Pixel calibration grid' })
    await waitFor(() => expect(stage).toHaveAttribute('data-ready'))
    const el = stage.querySelector('canvas')
    await expect(el).not.toBeNull()
    if (!el) return

    const style = getComputedStyle(el)
    await expect(style.imageRendering).toBe('pixelated')
    await expect(el.width).toBe(CALIBRATION_SIZE.width)
    await expect(Number.parseFloat(style.width) * window.devicePixelRatio).toBeCloseTo(CALIBRATION_SIZE.width * 3, 5)
  },
})
