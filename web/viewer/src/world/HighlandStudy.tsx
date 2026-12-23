import { useCallback } from 'react'
import { Layer } from '../art/layers'
import { PALETTES } from '../art/palette'
import { PixelStage } from '../pixi/PixelStage'
import { HIGHLAND_SIZE, highlandRuns } from './highland'

export function HighlandStudy({ mode }: { mode: 'day' | 'night' }) {
  const runs = useCallback(() => highlandRuns(), [])
  return (
    <div style={{ height: '100vh' }}>
      <PixelStage
        logicalWidth={HIGHLAND_SIZE.width}
        logicalHeight={HIGHLAND_SIZE.height}
        background={PALETTES[mode].sky}
        label={`Highland study, ${mode}`}
      >
        <Layer runs={runs} mode={mode} />
      </PixelStage>
    </div>
  )
}
