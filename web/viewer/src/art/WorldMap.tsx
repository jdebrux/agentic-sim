import { useCallback } from 'react'
import { AnimatedLayer, Layer } from './layers'
import { labelRuns, railRuns, sceneryRuns, walkerRuns } from './layout'
import { useStep } from './useStep'

export function WorldMap({ mode, animate }: { mode: 'day' | 'night'; animate: boolean }) {
  const step = useStep(animate, 60)
  const scenery = useCallback(() => sceneryRuns(mode), [mode])
  const rails = useCallback(() => [...railRuns, ...labelRuns(mode)], [mode])
  return (
    <>
      <Layer runs={scenery} mode={mode} />
      <AnimatedLayer runs={walkerRuns} mode={mode} frame={step} />
      <Layer runs={rails} mode={mode} />
    </>
  )
}
