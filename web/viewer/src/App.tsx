import { CALIBRATION_SIZE, PixelGrid } from './pixi/PixelGrid'
import { PixelStage } from './pixi/PixelStage'

/** Phase 1 shell: the pixel-perfect stage showing the calibration grid. The world view replaces it in Phase 4. */
export function App() {
  return (
    <main style={{ height: '100%' }}>
      <PixelStage
        logicalWidth={CALIBRATION_SIZE.width}
        logicalHeight={CALIBRATION_SIZE.height}
        label="agentic-sim viewer: pixel calibration grid"
      >
        <PixelGrid />
      </PixelStage>
    </main>
  )
}
