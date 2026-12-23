import type { Graphics } from 'pixi.js'
import { useCallback } from 'react'
import { AnimatedLayer, Layer, paint } from './layers'
import { backgroundRuns, ITEMS } from './market'
import { PALETTES } from './palette'
import { useIdleFrame } from './useIdleFrame'

export function MarketSquare({ mode, animate }: { mode: 'day' | 'night'; animate: boolean }) {
  const frame = useIdleFrame(animate)
  const background = useCallback((g: Graphics) => paint(g, backgroundRuns(mode), PALETTES[mode]), [mode])
  return (
    <>
      <pixiGraphics draw={background} />
      {ITEMS.map((item) =>
        item.animated ? (
          <AnimatedLayer key={item.id} runs={item.runs} mode={mode} frame={frame} />
        ) : (
          <Layer key={item.id} runs={item.runs} mode={mode} />
        ),
      )}
    </>
  )
}
